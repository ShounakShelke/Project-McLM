-- Project McLM Native Android App — Supabase PostgreSQL Schema & Storage RLS
-- Run inside the Supabase SQL Editor for your project.

create extension if not exists pgcrypto;

-- 1. User Profiles
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  display_name text,
  avatar_url text,
  preferences jsonb default '{"theme":"amoled","reading_mode":false,"dynamic_color":false}'::jsonb,
  updated_at timestamptz default now()
);

-- 2. Documents & PDFs Metadata
create table if not exists public.native_documents (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  title text not null,
  file_type text not null check (file_type in ('pdf', 'docx', 'md', 'txt', 'odt', 'rtf')),
  storage_path text not null,
  file_size_bytes bigint default 0,
  checksum_sha256 text,
  folder text default 'Root',
  is_starred boolean default false,
  last_page_index int default 0,
  last_scroll_offset float default 0.0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  deleted_at timestamptz
);

-- 3. PDF Annotations & Comments
create table if not exists public.annotations (
  id uuid default gen_random_uuid() primary key,
  document_id uuid references public.native_documents on delete cascade not null,
  user_id uuid references auth.users on delete cascade not null,
  page_index int not null,
  annotation_type text not null check (annotation_type in ('highlight', 'underline', 'strikethrough', 'note', 'ink')),
  payload jsonb not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_native_documents_user_id on public.native_documents(user_id);
create index if not exists idx_native_documents_updated_at on public.native_documents(updated_at desc);
create index if not exists idx_annotations_document_id on public.annotations(document_id);

-- 4. Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.native_documents enable row level security;
alter table public.annotations enable row level security;

drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users manage own documents" on public.native_documents;
create policy "Users manage own documents" on public.native_documents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own annotations" on public.annotations;
create policy "Users manage own annotations" on public.annotations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 5. Private Storage Bucket: mclm-files
insert into storage.buckets (id, name, public)
values ('mclm-files', 'mclm-files', false)
on conflict (id) do nothing;

drop policy if exists "mclm_files_owner_all" on storage.objects;
create policy "mclm_files_owner_all"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'mclm-files' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'mclm-files' and (storage.foldername(name))[1] = auth.uid()::text);
