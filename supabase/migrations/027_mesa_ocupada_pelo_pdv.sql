-- 027 - marca a mesa como ocupada quando um pedido aberto e lancado nela,
-- venha de onde vier (PDV, QR, outra RPC). Antes so o pedido pelo QR (023/025)
-- fazia isso; mesas abertas pelo PDV ficavam 'livre' e o trigger de liberacao
-- (024/025), que so mexe em mesas 'ocupada', nunca agia nelas.
--
-- Regras:
--   * Dispara apos INSERT em vendas com mesa_ref ou mesa_id.
--   * So conta pedido aberto (nao cancelado, nao finalizado/entregue).
--   * Vinculo: mesa_id quando houver; senao mesa_ref = mesas.nome (como a 024).
--   * Mesa reservada tambem passa a ocupada (cliente sentou).
-- Idempotente: pode rodar mais de uma vez.

begin;

create or replace function public.app_ocupar_mesa_apos_pedido()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.organizacao_id is null
     or (new.mesa_ref is null and new.mesa_id is null) then
    return null;
  end if;

  if coalesce(new.status, '') in ('cancelada', 'cancelado')
     or coalesce(new.status_operacional, '') in ('finalizado', 'entregue', 'cancelado') then
    return null;
  end if;

  update public.mesas m
     set status = 'ocupada',
         updated_at = now()
   where m.organizacao_id = new.organizacao_id
     and m.status <> 'ocupada'
     and (
       (new.mesa_id is not null and m.id = new.mesa_id)
       or (new.mesa_id is null and m.nome = new.mesa_ref)
     );

  return null;
end;
$$;

revoke all on function public.app_ocupar_mesa_apos_pedido() from public;

drop trigger if exists trg_vendas_ocupar_mesa on public.vendas;
create trigger trg_vendas_ocupar_mesa
after insert on public.vendas
for each row
when (new.mesa_ref is not null or new.mesa_id is not null)
execute function public.app_ocupar_mesa_apos_pedido();

-- Corrige mesas que hoje tem pedido aberto mas ficaram 'livre'.
update public.mesas m
   set status = 'ocupada',
       updated_at = now()
 where m.status = 'livre'
   and exists (
     select 1
       from public.vendas v
      where v.organizacao_id = m.organizacao_id
        and (v.mesa_id = m.id or (v.mesa_id is null and v.mesa_ref = m.nome))
        and coalesce(v.status, '') not in ('cancelada', 'cancelado')
        and coalesce(v.status_operacional, '') not in ('finalizado', 'entregue', 'cancelado')
   );

commit;
