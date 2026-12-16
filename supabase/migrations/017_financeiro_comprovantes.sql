-- =====================================================================
-- 017_financeiro_comprovantes.sql
-- Comprovantes/notas nos lançamentos financeiros e PDFs nos comprovantes
-- da Saúde Financeira.
--
-- ADITIVA E REVERSÍVEL.
-- =====================================================================
BEGIN;

alter table despesas
  add column if not exists comprovante_path text;

-- Saúde Financeira: aceita também recibos/notas em PDF.
update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
 where id = 'saude-comprovantes';

-- Financeiro: bucket privado por organização, caminho <organizacao_id>/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'financeiro-comprovantes',
  'financeiro-comprovantes',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists financeiro_comprovantes_select on storage.objects;
drop policy if exists financeiro_comprovantes_insert on storage.objects;
drop policy if exists financeiro_comprovantes_update on storage.objects;
drop policy if exists financeiro_comprovantes_delete on storage.objects;

create policy financeiro_comprovantes_select on storage.objects for select
  using (
    bucket_id = 'financeiro-comprovantes'
    and (storage.foldername(name))[1] = (
      select organizacao_id::text from public.perfis where id = auth.uid()
    )
  );

create policy financeiro_comprovantes_insert on storage.objects for insert
  with check (
    bucket_id = 'financeiro-comprovantes'
    and (storage.foldername(name))[1] = (
      select organizacao_id::text from public.perfis where id = auth.uid()
    )
  );

create policy financeiro_comprovantes_update on storage.objects for update
  using (
    bucket_id = 'financeiro-comprovantes'
    and (storage.foldername(name))[1] = (
      select organizacao_id::text from public.perfis where id = auth.uid()
    )
  )
  with check (
    bucket_id = 'financeiro-comprovantes'
    and (storage.foldername(name))[1] = (
      select organizacao_id::text from public.perfis where id = auth.uid()
    )
  );

create policy financeiro_comprovantes_delete on storage.objects for delete
  using (
    bucket_id = 'financeiro-comprovantes'
    and (storage.foldername(name))[1] = (
      select organizacao_id::text from public.perfis where id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------
-- DOWN (manual):
-- alter table despesas drop column if exists comprovante_path;
-- delete from storage.buckets where id = 'financeiro-comprovantes';
-- update storage.buckets
--    set file_size_limit = 5242880,
--        allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
--  where id = 'saude-comprovantes';
-- ---------------------------------------------------------------------
COMMIT;
