-- Each scheduled invocation receives its own single-use request ID. Keep credentials
-- out of cron job text and HTTP headers. Only the service role can consume tickets.
create extension if not exists pg_net with schema extensions;
create table private.support_dispatch_tickets(
 ticket uuid primary key default gen_random_uuid(),
 purpose text not null check (purpose in ('dispatch','probe')),
 expires_at timestamptz not null default now()+interval '90 seconds'
);
revoke all on private.support_dispatch_tickets from public,anon,authenticated;
create function public.consume_support_ticket(request_ticket uuid)
returns text language sql security definer set search_path='' as $$
 delete from private.support_dispatch_tickets where ticket=request_ticket and expires_at>now()
 returning purpose;
$$;
revoke all on function public.consume_support_ticket(uuid) from public,anon,authenticated;
grant execute on function public.consume_support_ticket(uuid) to service_role;

create function private.invoke_support_worker(project_ref text, task text default 'dispatch')
returns bigint language plpgsql security invoker set search_path='' as $$
declare token uuid;
begin
 if project_ref !~ '^[a-z0-9]{20}$' then raise exception 'Invalid project'; end if;
 delete from private.support_dispatch_tickets where expires_at<=now();
 insert into private.support_dispatch_tickets(purpose) values(task) returning ticket into token;
 return net.http_post(
  url:='https://'||project_ref||'.supabase.co/functions/v1/paid-support',
  headers:=jsonb_build_object('Content-Type','application/json','x-support-ticket',token),
  body:='{}'::jsonb,timeout_milliseconds:=100000);
end $$;
revoke all on function private.invoke_support_worker(text,text) from public,anon,authenticated;
