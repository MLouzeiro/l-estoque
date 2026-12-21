-- Fase 2 - libera a mesa automaticamente quando o ultimo pedido aberto dela
-- e finalizado ou cancelado. Depende da 022 (vendas.mesa_ref/status_operacional)
-- e da 023 (public.mesas).
--
-- Regras:
--   * Dispara quando status_operacional passa a 'finalizado', 'entregue' ou
--     'cancelado', ou quando status passa a 'cancelada'/'cancelado'.
--   * So libera se nao houver outro pedido aberto com o mesmo mesa_ref na org.
--   * So altera mesas com status 'ocupada' (reservada/livre ficam como estao).
--   * O vinculo e pelo nome (mesa_ref = mesas.nome), como gravado pela 023.

begin;

create or replace function public.app_liberar_mesa_apos_pedido()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_encerrado_agora boolean;
  v_ainda_aberto boolean;
begin
  if new.mesa_ref is null or new.organizacao_id is null then
    return null;
  end if;

  v_encerrado_agora :=
    (coalesce(new.status_operacional, '') in ('finalizado', 'entregue', 'cancelado')
       and new.status_operacional is distinct from old.status_operacional)
    or (coalesce(new.status, '') in ('cancelada', 'cancelado')
       and new.status is distinct from old.status);

  if not v_encerrado_agora then
    return null;
  end if;

  select exists (
    select 1
      from public.vendas v
     where v.organizacao_id = new.organizacao_id
       and v.mesa_ref = new.mesa_ref
       and v.id <> new.id
       and coalesce(v.status, '') not in ('cancelada', 'cancelado')
       and coalesce(v.status_operacional, '') not in ('finalizado', 'entregue', 'cancelado')
  ) into v_ainda_aberto;

  if v_ainda_aberto then
    return null;
  end if;

  update public.mesas
     set status = 'livre',
         updated_at = now()
   where organizacao_id = new.organizacao_id
     and nome = new.mesa_ref
     and status = 'ocupada';

  return null;
end;
$$;

revoke all on function public.app_liberar_mesa_apos_pedido() from public;

drop trigger if exists trg_vendas_liberar_mesa on public.vendas;
create trigger trg_vendas_liberar_mesa
after update of status, status_operacional on public.vendas
for each row
when (new.mesa_ref is not null)
execute function public.app_liberar_mesa_apos_pedido();

create index if not exists idx_vendas_org_mesa_ref
  on public.vendas (organizacao_id, mesa_ref)
  where mesa_ref is not null;

commit;
