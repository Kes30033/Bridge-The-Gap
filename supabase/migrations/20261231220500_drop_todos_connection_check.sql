-- The connection check is done; nothing reads this table any more.
-- Run by hand in Supabase's SQL Editor on Dec 31, 2026, so Supabase's own
-- migration list doesn't show it. "if exists" makes it safe to apply again.
drop table if exists public.todos;
