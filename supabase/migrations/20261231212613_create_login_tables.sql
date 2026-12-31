-- Customer and employee logins (test version, made-up data only).
create type public.app_role as enum ('customer', 'employee');
create type public.project_status as enum ('planning', 'design', 'revisions', 'live');
create type public.request_status as enum ('new', 'in progress', 'done');

create table public.clients (
  id bigint generated always as identity primary key,
  name text not null,
  package text not null check (package in ('Footbridge', 'Crossing', 'Full Span'))
);

-- One row per login. No row means no access to anything.
create table public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null,
  client_id bigint references public.clients (id) on delete cascade,
  check ((role = 'customer') = (client_id is not null))
);

create table public.projects (
  id bigint generated always as identity primary key,
  client_id bigint not null references public.clients (id) on delete cascade,
  name text not null,
  status public.project_status not null default 'planning',
  target_date date
);

create table public.edit_requests (
  id bigint generated always as identity primary key,
  client_id bigint not null references public.clients (id) on delete cascade,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  message text not null check (char_length(message) between 1 and 2000),
  status public.request_status not null default 'new',
  created_at timestamptz not null default now()
);

create table public.sales_metrics (
  month date primary key,
  revenue numeric(10, 2) not null,
  new_clients int not null
);

create index on public.user_roles (client_id);
create index on public.projects (client_id);
create index on public.edit_requests (client_id);
create index on public.edit_requests (created_by);

-- Role lookups live outside the public API.
create schema private;
grant usage on schema private to authenticated;

create function private.is_employee() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'employee') $$;

create function private.my_client_id() returns bigint
language sql stable security definer set search_path = ''
as $$ select client_id from public.user_roles where user_id = auth.uid() and role = 'customer' $$;

revoke all on function private.is_employee(), private.my_client_id() from public;
grant execute on function private.is_employee(), private.my_client_id() to authenticated;

alter table public.clients enable row level security;
alter table public.user_roles enable row level security;
alter table public.projects enable row level security;
alter table public.edit_requests enable row level security;
alter table public.sales_metrics enable row level security;

revoke all on public.clients, public.user_roles, public.projects, public.edit_requests, public.sales_metrics
  from anon, authenticated;
grant select on public.clients, public.user_roles, public.projects, public.edit_requests, public.sales_metrics
  to authenticated;
grant insert (client_id, message) on public.edit_requests to authenticated;
grant update (status) on public.edit_requests to authenticated;
grant update (status, target_date) on public.projects to authenticated;

create policy "See own role" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Employees see all clients, customers their own" on public.clients for select to authenticated
  using ((select private.is_employee()) or id = (select private.my_client_id()));
create policy "Employees see all projects, customers their own" on public.projects for select to authenticated
  using ((select private.is_employee()) or client_id = (select private.my_client_id()));
create policy "Employees update projects" on public.projects for update to authenticated
  using ((select private.is_employee())) with check ((select private.is_employee()));
create policy "Employees see all requests, customers their own" on public.edit_requests for select to authenticated
  using ((select private.is_employee()) or client_id = (select private.my_client_id()));
create policy "Customers send requests for their own client" on public.edit_requests for insert to authenticated
  with check (client_id = (select private.my_client_id()));
create policy "Employees update requests" on public.edit_requests for update to authenticated
  using ((select private.is_employee())) with check ((select private.is_employee()));
create policy "Employees see sales" on public.sales_metrics for select to authenticated
  using ((select private.is_employee()));

-- Made-up sample data.
insert into public.clients (name, package) values
  ('Sample Bakery', 'Footbridge'), ('Sample Yoga Studio', 'Crossing'), ('Sample Outfitters', 'Full Span');
insert into public.projects (client_id, name, status, target_date)
select c.id, v.name, v.status::public.project_status, v.target::date
from (values
  ('Sample Bakery', 'New website', 'live', '2026-12-11'),
  ('Sample Yoga Studio', 'Website with class booking', 'revisions', '2027-01-15'),
  ('Sample Outfitters', 'Online store', 'planning', '2027-01-29')
) as v (client, name, status, target)
join public.clients c on c.name = v.client;
insert into public.edit_requests (client_id, message)
select id, 'Please update our holiday hours.' from public.clients where name = 'Sample Bakery';
insert into public.sales_metrics (month, revenue, new_clients) values
  ('2026-07-01', 400, 1), ('2026-08-01', 525, 1), ('2026-09-01', 650, 1),
  ('2026-10-01', 800, 1), ('2026-11-01', 1050, 2), ('2026-12-01', 1200, 1);
