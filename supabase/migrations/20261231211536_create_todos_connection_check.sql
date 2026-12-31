-- Connection check: one public, read-only sample row.
create table public.todos (
  id bigint generated always as identity primary key,
  title text not null
);

alter table public.todos enable row level security;

create policy "Anyone can read todos"
  on public.todos for select
  to anon, authenticated
  using (true);

-- Visitors can read and do nothing else.
revoke all on public.todos from anon, authenticated;
grant select on public.todos to anon, authenticated;

insert into public.todos (title) values ('Hello from Supabase');
