-- =====================================================================
-- 015_saude_comprovantes.sql - Foto/comprovante nas transacoes da Saude
--
-- ADITIVA E REVERSIVEL. Cria a coluna comprovante_path em saude_transacoes
-- e o bucket privado saude-comprovantes (1 pasta por usuario autenticado).
-- =====================================================================
BEGIN;

alter table saude_transacoes
  add column if not exists comprovante_path text;

-- Bucket privado: a aplicacao gera URL assinada para visualizar.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'saude-comprovantes',
  'saude-comprovantes',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Politicas de Storage: cada usuario so acessa a propria pasta (<uid>/...).
drop policy if exists saude_comprovantes_select on storage.objects;
drop policy if exists saude_comprovantes_insert on storage.objects;
drop policy if exists saude_comprovantes_update on storage.objects;
drop policy if exists saude_comprovantes_delete on storage.objects;

create policy saude_comprovantes_select on storage.objects for select
  using (bucket_id = 'saude-comprovantes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy saude_comprovantes_insert on storage.objects for insert
  with check (bucket_id = 'saude-comprovantes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy saude_comprovantes_update on storage.objects for update
  using (bucket_id = 'saude-comprovantes' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'saude-comprovantes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy saude_comprovantes_delete on storage.objects for delete
  using (bucket_id = 'saude-comprovantes' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------
-- DOWN (manual):
-- alter table saude_transacoes drop column if exists comprovante_path;
-- delete from storage.buckets where id = 'saude-comprovantes';
-- ---------------------------------------------------------------------
COMMIT;
