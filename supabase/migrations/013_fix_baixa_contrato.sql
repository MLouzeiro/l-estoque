-- =====================================================================
-- 013_fix_baixa_contrato.sql — Corrige baixa de parcela de contrato
--
-- Sintomas que esta migration corrige:
--   * ao editar "Valor Pago" em /contratos/:id nada é salvo (erro silencioso);
--   * o total recebido do contrato não muda;
--   * parcelas antigas (backfill da 004) somam baixa em dobro e estouram
--     o saldo do título ("Baixa maior que o saldo do título").
--   * recebimentos MAIORES que a parcela (juros/acréscimo) eram bloqueados;
--     agora a baixa registra exatamente o valor recebido, para mais ou para
--     menos (pagamento parcial).
--
-- Causas:
--   1) o trigger 008 só reconhecia baixas cujo origem_baixa_id começa com
--      'contrato_item:'; as baixas do backfill começam com
--      'backfill:contrato_item:' e não eram consideradas;
--   2) o delta era calculado por "existe baixa com prefixo", não pela soma
--      real das baixas ativas;
--   3) financeiro_conta_por_forma() devolvia NULL quando a organização não
--      tinha a conta 'Caixa'/'Banco/Pix', e titulo_baixas.conta_id é NOT NULL
--      — o UPDATE inteiro falhava e a UI (sem tratar erro) fingia que salvou;
--   4) a guarda de saldo do título bloqueava qualquer baixa acima do valor da
--      parcela, mesmo quando o valor recebido era maior.
--
-- COMO RODAR: Supabase SQL Editor, depois da 012. Idempotente e aditiva
-- (não apaga títulos, itens, baixas nem contas).
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- 1) Garante as contas padrão em todas as organizações (mesma lógica da 004).
--    Aditivo: só cria o que falta, nunca altera nem remove existentes.
-- ---------------------------------------------------------------------
INSERT INTO contas_financeiras (organizacao_id, nome, tipo)
SELECT id, 'Caixa', 'caixa' FROM organizacoes
ON CONFLICT (organizacao_id, nome) DO NOTHING;

INSERT INTO contas_financeiras (organizacao_id, nome, tipo)
SELECT id, 'Banco/Pix', 'banco' FROM organizacoes
ON CONFLICT (organizacao_id, nome) DO NOTHING;

-- ---------------------------------------------------------------------
-- 2) conta_por_forma com fallback: se a conta pelo nome não existir, usa
--    qualquer conta da organização (preferindo caixa). Só retorna NULL se a
--    organização realmente não tiver conta alguma.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION financeiro_conta_por_forma(p_organizacao_id UUID, p_forma TEXT)
RETURNS UUID
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_nome TEXT;
  v_id UUID;
BEGIN
  IF financeiro_norm_texto(p_forma) = 'dinheiro' OR coalesce(p_forma, '') = '' THEN
    v_nome := 'Caixa';
  ELSE
    v_nome := 'Banco/Pix';
  END IF;

  SELECT id INTO v_id
    FROM contas_financeiras
   WHERE organizacao_id = p_organizacao_id AND nome = v_nome
   LIMIT 1;

  IF v_id IS NULL THEN
    SELECT id INTO v_id
      FROM contas_financeiras
     WHERE organizacao_id = p_organizacao_id
     ORDER BY (tipo = 'caixa') DESC, nome
     LIMIT 1;
  END IF;

  RETURN v_id;
END $$;

-- ---------------------------------------------------------------------
-- 2b) Permite baixa acima do saldo somente quando ela vem da sincronização
--     de parcela de contrato (recebimento maior que a parcela). As baixas
--     lançadas manualmente no Financeiro continuam limitadas ao saldo.
--     Fora desse fluxo, a função é idêntica à da 003.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_baixa_before_insert() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_status TEXT; v_valor NUMERIC(12,2); v_pago NUMERIC(12,2);
BEGIN
  IF financeiro_periodo_fechado(NEW.organizacao_id, NEW.data)
     AND NOT financeiro_tem_skip_fechamento() THEN
    RAISE EXCEPTION 'Período fechado: baixa de % bloqueada', NEW.data;
  END IF;
  SELECT status, valor INTO v_status, v_valor
  FROM titulos WHERE organizacao_id = NEW.organizacao_id AND id = NEW.titulo_id FOR UPDATE;
  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Título % não encontrado', NEW.titulo_id;
  END IF;
  IF v_status = 'cancelado' THEN
    RAISE EXCEPTION 'Baixa em título cancelado não é permitida';
  END IF;
  SELECT coalesce(sum(valor),0) INTO v_pago FROM titulo_baixas
  WHERE organizacao_id = NEW.organizacao_id AND titulo_id = NEW.titulo_id
    AND estornada_em IS NULL AND id <> NEW.id;
  IF NEW.valor > (v_valor - v_pago)
     AND current_setting('app.sync_contrato', true) IS DISTINCT FROM 'item' THEN
    RAISE EXCEPTION 'Baixa (%) maior que o saldo do título (%)',
      NEW.valor, (v_valor - v_pago);
  END IF;
  RETURN NEW;
END $$;

-- ---------------------------------------------------------------------
-- 3) Trigger parcela -> título/baixa, reconciliando pela SOMA das baixas.
--    - target = valor_pago (aceita parcial e recebimento acima da parcela)
--    - atual  = soma das baixas ativas (qualquer origem, inclusive backfill)
--    - se target > atual: insere a diferença (uma única baixa)
--    - se target < atual: estorna baixas até chegar perto do target e
--      reinsere o excedente estornado, para o total ficar exatamente target
--    - edição de data/descrição (sem mudar valor/valor_pago) não mexe em baixa
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sync_contrato_item_para_titulo() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t_id UUID;
  v_pago NUMERIC(12,2);
  v_target NUMERIC(12,2);
  v_atual NUMERIC(12,2);
  v_venc DATE;
  v_status_contrato TEXT;
  v_contraparte TEXT;
  v_contrato_id UUID;
  v_conta UUID;
  v_remover NUMERIC(12,2);
  v_estornado NUMERIC(12,2) := 0;
  v_reinserir NUMERIC(12,2);
  v_baixa RECORD;
BEGIN
  PERFORM set_config('app.skip_fechamento', 'on', true);

  -- Evita reentrada quando a baixa espelha o valor de volta no item.
  IF current_setting('app.sync_contrato', true) IN ('item', 'baixa') THEN
    RETURN new;
  END IF;

  IF tg_op = 'DELETE' THEN
    UPDATE titulos
       SET status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
     WHERE organizacao_id = old.organizacao_id
       AND origem = 'contrato' AND origem_id = old.id::text
       AND status <> 'cancelado';
    RETURN old;
  END IF;

  IF new.valor IS NULL OR new.valor <= 0 THEN RETURN new; END IF;

  SELECT c.id, lower(c.status), coalesce(c.razao_social, c.cliente)
    INTO v_contrato_id, v_status_contrato, v_contraparte
    FROM contratos c
   WHERE c.id = new.contrato_id;

  v_venc := new.data_execucao;
  IF v_venc IS NULL THEN RETURN new; END IF;

  INSERT INTO titulos
    (organizacao_id, tipo, valor, taxa, descricao, vencimento, competencia,
     status, origem, origem_id, contraparte, contrato_id, created_by)
  VALUES
    (new.organizacao_id, 'receita', new.valor, 0, new.descricao, v_venc,
     date_trunc('month', v_venc)::date,
     CASE WHEN v_status_contrato IN ('cancelado', 'concluido')
          THEN 'cancelado' ELSE 'aberto' END,
     'contrato', new.id::text, v_contraparte, v_contrato_id, auth.uid())
  ON CONFLICT (organizacao_id, origem, origem_id) DO UPDATE
    SET valor = excluded.valor,
        descricao = excluded.descricao,
        vencimento = excluded.vencimento,
        competencia = excluded.competencia,
        contraparte = excluded.contraparte
  RETURNING id INTO t_id;

  IF v_status_contrato IN ('cancelado', 'concluido') THEN
    IF NOT EXISTS (SELECT 1 FROM titulo_baixas
                    WHERE titulo_id = t_id AND estornada_em IS NULL) THEN
      UPDATE titulos
         SET status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
       WHERE id = t_id AND status <> 'quitado';
    END IF;
    RETURN new;
  END IF;

  -- Edição que não mexe em valor nem em valor_pago não deve estornar baixa.
  IF tg_op = 'UPDATE'
     AND new.valor_pago IS NOT DISTINCT FROM old.valor_pago
     AND new.valor IS NOT DISTINCT FROM old.valor THEN
    PERFORM financeiro_recalcular_titulo(new.organizacao_id, t_id);
    RETURN new;
  END IF;

  v_pago := greatest(coalesce(new.valor_pago, 0), 0);
  -- Alvo = valor realmente recebido: aceita pagamento parcial (menor) e
  -- recebimento acima da parcela (juros/acréscimo).
  v_target := v_pago;

  SELECT coalesce(sum(valor), 0) INTO v_atual
    FROM titulo_baixas
   WHERE organizacao_id = new.organizacao_id
     AND titulo_id = t_id
     AND estornada_em IS NULL;

  IF v_target > v_atual THEN
    v_conta := financeiro_conta_por_forma(new.organizacao_id, NULL);
    IF v_conta IS NULL THEN
      RAISE WARNING 'Contrato %: organização % sem conta financeira; baixa não registrada',
        new.contrato_id, new.organizacao_id;
    ELSE
      PERFORM set_config('app.sync_contrato', 'item', true);
      INSERT INTO titulo_baixas
        (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id,
         origem_baixa_id, created_by)
      VALUES
        (new.organizacao_id, t_id, v_target - v_atual,
         coalesce(new.data_recebimento, v_venc, financeiro_hoje_fortaleza()),
         NULL, v_conta,
         'contrato_item:' || new.id::text || ':' || v_target || ':'
           || gen_random_uuid()::text,
         auth.uid());
      PERFORM set_config('app.sync_contrato', '', true);
    END IF;

  ELSIF v_target < v_atual THEN
    v_remover := v_atual - v_target;

    FOR v_baixa IN
      SELECT id, valor
        FROM titulo_baixas
       WHERE organizacao_id = new.organizacao_id
         AND titulo_id = t_id
         AND estornada_em IS NULL
       ORDER BY valor DESC, created_at DESC
    LOOP
      EXIT WHEN v_remover <= 0;

      UPDATE titulo_baixas
         SET estornada_em = now(),
             estornada_por = auth.uid(),
             estorno_motivo = 'ajuste valor_pago (contrato_item ' || new.id::text || ')'
       WHERE id = v_baixa.id;

      v_remover := v_remover - v_baixa.valor;
      v_estornado := v_estornado + v_baixa.valor;
    END LOOP;

    -- Estornos são sempre da baixa inteira; devolve o que passou do alvo.
    v_reinserir := v_estornado - (v_atual - v_target);
    IF v_reinserir > 0 THEN
      v_conta := financeiro_conta_por_forma(new.organizacao_id, NULL);
      IF v_conta IS NOT NULL THEN
        PERFORM set_config('app.sync_contrato', 'item', true);
        INSERT INTO titulo_baixas
          (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id,
           origem_baixa_id, created_by)
        VALUES
          (new.organizacao_id, t_id, v_reinserir,
           coalesce(new.data_recebimento, v_venc, financeiro_hoje_fortaleza()),
           NULL, v_conta,
           'contrato_item:' || new.id::text || ':' || v_target || ':'
             || gen_random_uuid()::text,
           auth.uid());
        PERFORM set_config('app.sync_contrato', '', true);
      END IF;
    END IF;
  END IF;

  PERFORM financeiro_recalcular_titulo(new.organizacao_id, t_id);
  RETURN new;
END $$;

-- Recria o trigger apontando para a versão corrigida (idempotente).
DROP TRIGGER IF EXISTS trg_contrato_itens_sync ON contrato_itens;
CREATE TRIGGER trg_contrato_itens_sync
  AFTER INSERT OR UPDATE OR DELETE ON contrato_itens
  FOR EACH ROW EXECUTE FUNCTION sync_contrato_item_para_titulo();

COMMIT;

-- =====================================================================
-- VERIFICAÇÃO (somente leitura). Rode depois da migration.
-- Cada linha compara o valor_pago legado com a soma das baixas ativas.
-- O ideal é diff = 0.0000 para todas as parcelas.
-- =====================================================================
-- SELECT i.organizacao_id, i.descricao, i.valor, i.valor_pago,
--        coalesce(sum(b.valor) FILTER (WHERE b.estornada_em IS NULL), 0) AS baixas_ativas,
--        coalesce(sum(b.valor) FILTER (WHERE b.estornada_em IS NULL), 0)
--          - greatest(coalesce(i.valor_pago, 0), 0) AS diff
--   FROM contrato_itens i
--   JOIN titulos t
--     ON t.organizacao_id = i.organizacao_id
--    AND t.origem = 'contrato'
--    AND t.origem_id = i.id::text
--   LEFT JOIN titulo_baixas b ON b.titulo_id = t.id
--  GROUP BY i.organizacao_id, i.id, i.descricao, i.valor, i.valor_pago
-- HAVING coalesce(sum(b.valor) FILTER (WHERE b.estornada_em IS NULL), 0)
--        <> greatest(coalesce(i.valor_pago, 0), 0)
--  ORDER BY i.organizacao_id, i.descricao;

-- Para corrigir divergências antigas, o caminho seguro é abrir cada parcela
-- divergente e salvar o "Valor Pago" novamente: o trigger novo reconcilia
-- pela soma e não apaga nenhuma baixa (apenas estorna o excedente).
