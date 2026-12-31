-- Replies to requests, an activity log, a request limit, and two-step login.

-- 1. Two-step login. Someone who has turned it on must enter their code before
-- the database shows them anything. Everyone else works as before.
create function private.login_complete() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    or not exists (
      select 1 from auth.mfa_factors
      where user_id = (select auth.uid()) and status = 'verified'
    )
$$;

create or replace function private.is_employee() returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.login_complete() and exists (
    select 1 from public.user_roles where user_id = auth.uid() and role = 'employee'
  )
$$;

create or replace function private.my_client_id() returns bigint
language sql stable security definer set search_path = ''
as $$
  select client_id from public.user_roles
  where user_id = auth.uid() and role = 'customer' and private.login_complete()
$$;

-- 2. Employees can reply to a request. The reply time is set here, not by the browser.
alter table public.edit_requests
  add column reply text check (char_length(reply) between 1 and 2000),
  add column replied_at timestamptz;
grant update (reply) on public.edit_requests to authenticated;

create function private.stamp_reply() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.reply is distinct from old.reply then
    new.replied_at := case when new.reply is null then null else now() end;
  end if;
  return new;
end $$;
create trigger stamp_reply before update on public.edit_requests
  for each row execute function private.stamp_reply();

-- 3. At most 10 requests an hour from each account.
create function private.limit_requests() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return new; end if;
  -- One at a time per account, so a burst can't slip past the count.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  if (select count(*) from public.edit_requests
      where created_by = auth.uid() and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'request_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger limit_requests before insert on public.edit_requests
  for each row execute function private.limit_requests();

-- 4. Activity log. Only the database writes to it, and only employees can read it.
create table public.activity_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor text not null,
  client_id bigint references public.clients (id) on delete cascade,
  summary text not null
);
create index on public.activity_log (at desc);
create index on public.activity_log (client_id);
alter table public.activity_log enable row level security;
revoke all on public.activity_log from anon, authenticated;
grant select on public.activity_log to authenticated;
create policy "Employees see activity" on public.activity_log for select to authenticated
  using ((select private.is_employee()));

create function private.log_activity(client bigint, what text) returns void
language sql security definer set search_path = ''
as $$
  insert into public.activity_log (actor, client_id, summary)
  values (coalesce((select email from auth.users where id = auth.uid()), 'Supabase dashboard'), client, what)
$$;

create function private.log_project() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    perform private.log_activity(new.client_id, format('Moved "%s" from %s to %s', new.name, old.status, new.status));
  end if;
  if new.target_date is distinct from old.target_date then
    perform private.log_activity(new.client_id, format('Changed the target date of "%s" from %s to %s', new.name,
      coalesce(to_char(old.target_date, 'FMMon FMDD, YYYY'), 'not set'), coalesce(to_char(new.target_date, 'FMMon FMDD, YYYY'), 'not set')));
  end if;
  return null;
end $$;
create trigger log_project after update on public.projects
  for each row execute function private.log_project();

create function private.log_request() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.log_activity(new.client_id, format('Sent request #%s', new.id));
    return null;
  end if;
  if new.status is distinct from old.status then
    perform private.log_activity(new.client_id, format('Moved request #%s from %s to %s', new.id, old.status, new.status));
  end if;
  if new.reply is distinct from old.reply then
    perform private.log_activity(new.client_id, format(
      case when new.reply is null then 'Removed the reply to request #%s' else 'Replied to request #%s' end, new.id));
  end if;
  return null;
end $$;
create trigger log_request after insert or update on public.edit_requests
  for each row execute function private.log_request();

-- Only the functions the access rules call directly are open to logged-in accounts.
revoke all on all functions in schema private from public;
grant execute on function private.is_employee(), private.my_client_id() to authenticated;
