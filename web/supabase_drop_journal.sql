-- Safe cleanup for removed Journal section (does NOT touch tracks, papers, surveys, literature_drafts, or library_documents)
DROP TABLE IF EXISTS public.journal_entries CASCADE;
