-- Project McLM v2.0 Supabase Migration
-- Creates literature_drafts and library_documents tables with RLS:
--   SELECT: public / guest / authenticated (read-only for guest)
--   INSERT / UPDATE / DELETE: authenticated admin (app_metadata.role = 'admin')

create table if not exists public.literature_drafts (
  id text primary key,
  track_id text not null default 'track-1',
  title text not null,
  subtitle text not null default '',
  author text not null default 'Shounak Shelke',
  target_venue text not null default 'EMNLP / ACL Findings',
  paper_ids jsonb not null default '[]'::jsonb,
  survey_ids jsonb not null default '[]'::jsonb,
  markdown_content text not null default '',
  latex_content text not null default '',
  bibtex_content text not null default '',
  files jsonb not null default '[]'::jsonb,
  layout_mode text not null default 'twocolumn',
  status text not null default 'Draft',
  tags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.library_documents (
  id text primary key,
  track_id text not null default 'track-1',
  filename text not null,
  title text not null,
  category text not null default 'Report',
  format text not null default 'markdown',
  content text not null default '',
  tags jsonb not null default '[]'::jsonb,
  summary text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.literature_drafts enable row level security;
alter table public.library_documents enable row level security;

-- Read access for everyone (Guest + Admin)
drop policy if exists "literature_drafts_public_read" on public.literature_drafts;
create policy "literature_drafts_public_read"
  on public.literature_drafts for select
  using (true);

drop policy if exists "library_documents_public_read" on public.library_documents;
create policy "library_documents_public_read"
  on public.library_documents for select
  using (true);

-- Write access strictly for authenticated Admin (Shounak)
drop policy if exists "literature_drafts_admin_write" on public.literature_drafts;
create policy "literature_drafts_admin_write"
  on public.literature_drafts for all
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "library_documents_admin_write" on public.library_documents;
create policy "library_documents_admin_write"
  on public.library_documents for all
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
