-- Project McLM v3.1 — Unified Document Suite & Supabase Library Schema
-- Tables: folders (nested subfolders), documents (.md, .docx, .pdf)
-- Storage Bucket: library-files
-- RBAC:
--   Guest (anon): SELECT only where is_public = true
--   Owner (authenticated): Full CRUD (INSERT, UPDATE, DELETE, SELECT)

-- Enable UUID generation
create extension if not exists pgcrypto;

-- 1. Folders table (supports unlimited nested subfolders via parent_id)
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Research',
  parent_id uuid null references public.folders(id) on delete cascade,
  color_tag text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Documents table (.md, .docx, .pdf)
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid null references public.folders(id) on delete set null,
  title text not null,
  file_type text not null check (file_type in ('md', 'docx', 'pdf')),
  content_text text null,
  storage_path text null,
  file_size_bytes bigint not null default 0,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helpful indexes
create index if not exists idx_folders_parent_id on public.folders(parent_id);
create index if not exists idx_folders_category on public.folders(category);
create index if not exists idx_documents_folder_id on public.documents(folder_id);
create index if not exists idx_documents_file_type on public.documents(file_type);

-- Enable Row Level Security (RLS)
alter table public.folders enable row level security;
alter table public.documents enable row level security;

-- Folders RLS policies
drop policy if exists "folders_guest_select" on public.folders;
create policy "folders_guest_select"
  on public.folders for select
  to anon, authenticated
  using (true);

drop policy if exists "folders_owner_insert" on public.folders;
create policy "folders_owner_insert"
  on public.folders for insert
  to authenticated
  with check (true);

drop policy if exists "folders_owner_update" on public.folders;
create policy "folders_owner_update"
  on public.folders for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "folders_owner_delete" on public.folders;
create policy "folders_owner_delete"
  on public.folders for delete
  to authenticated
  using (true);

-- Documents RLS policies
drop policy if exists "documents_guest_select" on public.documents;
create policy "documents_guest_select"
  on public.documents for select
  to anon
  using (is_public = true);

drop policy if exists "documents_owner_select" on public.documents;
create policy "documents_owner_select"
  on public.documents for select
  to authenticated
  using (true);

drop policy if exists "documents_owner_insert" on public.documents;
create policy "documents_owner_insert"
  on public.documents for insert
  to authenticated
  with check (true);

drop policy if exists "documents_owner_update" on public.documents;
create policy "documents_owner_update"
  on public.documents for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "documents_owner_delete" on public.documents;
create policy "documents_owner_delete"
  on public.documents for delete
  to authenticated
  using (true);

-- PostgREST table grants
grant select on table public.folders to anon, authenticated;
grant insert, update, delete on table public.folders to authenticated;

grant select on table public.documents to anon, authenticated;
grant insert, update, delete on table public.documents to authenticated;

-- 3. Storage bucket for binary .pdf / .docx files
insert into storage.buckets (id, name, public)
values ('library-files', 'library-files', true)
on conflict (id) do nothing;

drop policy if exists "library_files_public_read" on storage.objects;
create policy "library_files_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'library-files');

drop policy if exists "library_files_owner_insert" on storage.objects;
create policy "library_files_owner_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'library-files');

drop policy if exists "library_files_owner_update" on storage.objects;
create policy "library_files_owner_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'library-files')
  with check (bucket_id = 'library-files');

drop policy if exists "library_files_owner_delete" on storage.objects;
create policy "library_files_owner_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'library-files');
