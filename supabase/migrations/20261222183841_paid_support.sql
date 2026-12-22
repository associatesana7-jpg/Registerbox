-- Private work queue. No edits to payment records, receipt amounts or filing permissions.
create table private.support_settings (
 singleton boolean primary key default true check(singleton),
 email_ready boolean not null default false,
 whatsapp_number text check(whatsapp_number ~ '^[1-9][0-9]{7,14}$')
);
insert into private.support_settings default values;
create table private.support_preferences (
 customer uuid primary key references auth.users on delete cascade,
 email_enabled boolean not null default true,
 phone text unique, confirmed_at timestamptz,
 challenge uuid unique, expires_at timestamptz,
 changed_at timestamptz not null default now()
);
create table private.support_roster (
 staff uuid primary key references public.staff_profiles(user_id),
 public_name text not null check(length(trim(public_name)) between 1 and 60),
 available boolean not null default true
);
create view private.support_available as
 select r.* from private.support_roster r join public.staff_profiles s on s.user_id=r.staff
 where r.available and s.status='active' and exists (
 select from public.staff_roles sr join public.role_permissions rp using(role_id)
 join public.permissions p on p.id=rp.permission_id
 where sr.staff_user_id=r.staff and p.key='application.update');
create table private.support_cases (
 checkout uuid primary key references public.service_checkout_orders on delete cascade,
 reference uuid not null default gen_random_uuid() unique,
 coordinator uuid references private.support_roster(staff),
 stage text not null default 'Payment confirmed' check(stage in
 ('Payment confirmed','Team review','Information requested','In progress','Completed','Closed')),
 requested_at timestamptz,
 reply text,
 responded_at timestamptz,
 satisfaction smallint check(satisfaction between 1 and 5),
 rated_at timestamptz
);
create unique index support_short_ref on private.support_cases ((left(reference::text,13)));
create index support_coordinator_idx on private.support_cases(coordinator);
create table private.support_history (
 id bigint generated always as identity primary key,
 checkout uuid not null references private.support_cases on delete cascade,
 label text not null, recorded_at timestamptz not null default now()
);
create index support_history_idx on private.support_history(checkout,id desc);

create function private.support_event(target uuid, message text) returns void
language plpgsql set search_path='' as $$
declare eid bigint;
begin
 insert into private.support_history(checkout,label) values(target,message) returning id into eid;
 insert into public.notification_runs(user_id,business_id,template_key,channel,payload,dedupe_key)
 select o.user_id,o.business_id,'paid_support_v1',ch,jsonb_build_object('event',eid),
 'paid-support:'||eid||':'||ch
 from public.service_checkout_orders o cross join private.support_settings s
 left join private.support_preferences p on p.customer=o.user_id
 cross join (values('email'),('whatsapp')) channels(ch)
 where o.id=target and o.status='paid' and o.provider_mode='live' and
 ((ch='email' and s.email_ready and coalesce(p.email_enabled,true)) or
 (ch='whatsapp' and s.whatsapp_number is not null and p.phone is not null));
end $$;

create function private.support_assign() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.coordinator is null then
   select r.staff into new.coordinator from private.support_available r
   left join public.service_checkout_orders o on o.id=new.checkout
   left join public.applications a on a.id=o.application_id
   order by (r.staff=a.assigned_staff_id) desc nulls last,
   (select count(*) from private.support_cases c where c.coordinator=r.staff and c.stage not in ('Closed','Completed')),r.staff limit 1;
 elsif not exists(select from private.support_available where staff=new.coordinator) then
   raise exception 'Unavailable coordinator';
 end if;
 return new;
end $$;
create trigger assign_support before insert or update of coordinator on private.support_cases
 for each row execute function private.support_assign();

-- Backfill history silently. Do not contact historical buyers.
insert into private.support_cases(checkout) select id from public.service_checkout_orders where status='paid';
insert into private.support_history(checkout,label,recorded_at)
 select id,'Payment confirmed',paid_at from public.service_checkout_orders where status='paid';

create function private.support_payment() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into private.support_cases(checkout) values(new.id) on conflict do nothing;
 if found then perform private.support_event(new.id,'Payment confirmed'); end if;
 return new;
end $$;
create trigger paid_support after insert or update of status on public.service_checkout_orders
 for each row when(new.status='paid') execute function private.support_payment();

create function private.support_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.coordinator is distinct from old.coordinator then
   perform private.support_event(new.checkout,'Support contact updated');
 end if;
 if new.stage<>old.stage then
   perform private.support_event(new.checkout,new.stage);
 end if;
 if new.requested_at is distinct from old.requested_at then
   perform private.support_event(new.checkout,case when new.requested_at is null then coalesce(new.reply,'Team acknowledged your request') else 'Follow-up requested' end);
 end if;
 return new;
end $$;
create trigger support_change after update on private.support_cases for each row execute function private.support_change();

create function private.support_application() returns trigger language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 select o.id into target from public.service_checkout_orders o join private.support_cases c on c.checkout=o.id
 where o.application_id=new.id and o.business_id=new.business_id and o.status='paid';
 if found then
   perform private.support_event(target,case when new.certificate_document_id is not null and
    old.certificate_document_id is distinct from new.certificate_document_id then 'Certificate linked'
    else 'Application: '||lower(replace(new.status,'_',' ')) end);
 end if;
 return new;
end $$;
create trigger application_support after update of status,certificate_document_id on public.applications
 for each row when(new.deleted_at is null and (new.status<>old.status or
 (new.certificate_document_id is not null and new.certificate_document_id is distinct from old.certificate_document_id))
 and current_user not in ('anon','authenticated')) execute function private.support_application();

-- The customer RPC never accepts a user ID, destination, staff ID or event text.
create function public.my_paid_support(action text default 'read', target uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); token uuid;
begin
 if me is null then raise exception 'Sign in first'; end if;
 if action ~ '^rate_[1-5]$' then
   update private.support_cases c set satisfaction=right(action,1)::smallint, rated_at=now()
    from public.service_checkout_orders o where o.id=c.checkout and o.id=target and o.user_id=me and o.status='paid'
    and c.responded_at is not null and c.requested_at is null;
 elsif action='follow' then
   update private.support_cases c set requested_at=now()
    from public.service_checkout_orders o where o.id=c.checkout and o.id=target and o.user_id=me and o.status='paid' and c.requested_at is null;
 elsif action in ('email_on','email_off','connect','disconnect') then
   insert into private.support_preferences(customer) values(me) on conflict do nothing;
   if action='connect' and exists(select from private.support_settings where whatsapp_number is not null) then
     update private.support_preferences set challenge=gen_random_uuid(),expires_at=now()+interval '10 minutes',changed_at=now()
      where customer=me and phone is null returning challenge into token;
   elsif action='disconnect' then
     update private.support_preferences set phone=null,challenge=null,confirmed_at=null,changed_at=now() where customer=me;
   elsif action in ('email_on','email_off') then
     update private.support_preferences set email_enabled=(action='email_on'),changed_at=now() where customer=me;
   end if;
   if action in ('disconnect','email_off') then
     update public.notification_runs set status='cancelled' where user_id=me and template_key='paid_support_v1'
     and channel=case when action='disconnect' then 'whatsapp' else 'email' end and status='queued';
   end if;
 elsif action is distinct from 'read' then raise exception 'Invalid action';
 end if;
 return (select jsonb_build_object(
 'emailReady',s.email_ready and u.email_confirmed_at is not null and u.email is not null,
 'email',coalesce(p.email_enabled,true),'waReady',s.whatsapp_number is not null,
 'phone',right(p.phone,4),'connect', 'https://wa.me/'||s.whatsapp_number||'?text=START%20'||token,
 'cases',coalesce((select jsonb_agg(jsonb_build_object(
 'id',o.id,'app',a.id,'business',o.business_id,'title',o.package_title,'mode',o.provider_mode,
 'ref',left(c.reference::text,13),'owner',r.public_name,'pending',c.requested_at,'responded',c.responded_at,'rating',c.satisfaction,
 'status',a.status,'stage',c.stage,
 'history',(select jsonb_agg(h order by h.id desc) from
 (select id,label,recorded_at from private.support_history where checkout=o.id order by id desc limit 10) h)
 ) order by o.paid_at desc)
 from public.service_checkout_orders o join private.support_cases c on c.checkout=o.id
 left join private.support_available r on r.staff=c.coordinator
 left join public.applications a on a.id=o.application_id and a.business_id=o.business_id and a.deleted_at is null
 where o.user_id=me and o.status='paid'),'[]'::jsonb))
 from auth.users u cross join private.support_settings s left join private.support_preferences p on p.customer=u.id where u.id=me);
end $$;
revoke all on function public.my_paid_support(text,uuid) from public,anon;
grant execute on function public.my_paid_support(text,uuid) to authenticated;

-- Only the signature-verifying webhook and scheduled dispatcher use these RPCs.
create function public.support_inbound(sender text, command text) returns void
language plpgsql security definer set search_path='' as $$
declare owner_id uuid;
begin
 if sender !~ '^[1-9][0-9]{7,14}$' then return; end if;
 if upper(command)='STOP' then
   update private.support_preferences set phone=null,confirmed_at=null,challenge=null,changed_at=now()
    where phone=sender returning customer into owner_id;
   update public.notification_runs set status='cancelled' where user_id=owner_id and template_key='paid_support_v1' and channel='whatsapp' and status='queued';
 elsif command ~* '^START [a-f0-9-]{36}$' then
   update private.support_preferences set phone=sender,confirmed_at=now(),challenge=null,changed_at=now()
    where challenge::text=lower(substr(command,7)) and expires_at>now() and phone is null
    and not exists(select from private.support_preferences where phone=sender);
 end if;
end $$;

create function public.claim_paid_update() returns jsonb
language plpgsql security definer set search_path='' as $$
declare job public.notification_runs; recipient text; message text; ref text;
begin
 -- Ambiguous deliveries need provider reconciliation, never a blind resend.
 update public.notification_runs set status='failed',error_code='check_provider'
 where template_key='paid_support_v1' and status='processing' and updated_at<now()-interval '10 minutes';
 select * into job from public.notification_runs where template_key='paid_support_v1'
 and status='queued' and scheduled_for<=now() order by scheduled_for,created_at limit 1 for update skip locked;
 if not found then return null; end if;
 select case when job.channel='email' and s.email_ready and coalesce(p.email_enabled,true)
 and u.email_confirmed_at is not null then u.email
 when job.channel='whatsapp' and s.whatsapp_number is not null and p.confirmed_at<=job.created_at then p.phone end,
 h.label,left(c.reference::text,13)
 into recipient,message,ref
 from private.support_history h join private.support_cases c using(checkout)
 join public.service_checkout_orders o on o.id=h.checkout join auth.users u on u.id=o.user_id
 cross join private.support_settings s left join private.support_preferences p on p.customer=u.id
 where h.id=(job.payload->>'event')::bigint and o.status='paid' and o.provider_mode='live'
 and o.user_id=job.user_id and job.created_at>now()-interval '24 hours';
 if recipient is null then
   update public.notification_runs set status='cancelled' where id=job.id;
   return '{"skip":true}'::jsonb;
 end if;
 update public.notification_runs set status='processing',attempts=attempts+1,updated_at=now() where id=job.id;
 return jsonb_build_object('id',job.id,'recipient',recipient,'channel',job.channel,'label',message,'ref',ref,'attempt',job.attempts+1);
end $$;
revoke all on function public.claim_paid_update(),public.support_inbound(text,text) from public,anon,authenticated;
grant execute on function public.claim_paid_update(),public.support_inbound(text,text) to service_role;
revoke all on private.support_settings,private.support_preferences,private.support_cases,private.support_history,private.support_roster,private.support_available from public,anon,authenticated;

create function public.paid_support_queue(page_start int) returns table(
 id uuid, ref text, package text, business uuid, owner_name text, stage text,
 requested timestamptz, linked boolean, mode text, paid timestamptz)
language sql security definer set search_path='' as $$
 select o.id,left(c.reference::text,13),o.package_title,o.business_id,r.public_name,c.stage,
 c.requested_at,o.application_id is not null,o.provider_mode,o.paid_at
 from private.support_cases c join public.service_checkout_orders o on o.id=c.checkout
 left join private.support_available r on r.staff=c.coordinator where o.status='paid'
 order by c.requested_at nulls last,o.paid_at desc,o.id limit 100 offset page_start
$$;
create table private.support_actions (
 actor uuid not null, checkout uuid not null, operation text not null, at_time timestamptz default now()
);
create function public.handle_paid_support(actor_id uuid, target uuid, operation text) returns boolean
language plpgsql security definer set search_path='' as $$
declare is_reply boolean:=operation in ('acknowledge','Your coordinator is reviewing your request',
 'Please check your open document requests','Please contact the team to discuss your case');
 is_stage boolean:=operation in ('Team review','Information requested','In progress','Completed','Closed');
begin
 if not exists(select from private.support_available where staff=actor_id) then return false; end if;
 update private.support_cases c set
   coordinator=case when operation='claim' then actor_id else c.coordinator end,
   responded_at=case when is_reply then now() else c.responded_at end,
   requested_at=case when is_reply then null else c.requested_at end,
   reply=case when is_reply and operation<>'acknowledge' then operation end,
   stage=case when is_stage then operation else c.stage end
 from public.service_checkout_orders o where c.checkout=target and o.id=target and o.status='paid' and
 ((operation='claim' and not exists(select from private.support_available where staff=c.coordinator))
 or (c.coordinator=actor_id and ((is_reply and c.requested_at is not null)
 or (o.application_id is null and is_stage))));
 if not found then return false; end if;
 insert into private.support_actions(actor,checkout,operation) values(actor_id,target,operation);
 return true;
end $$;
revoke all on function public.paid_support_queue(int),public.handle_paid_support(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.paid_support_queue(int),public.handle_paid_support(uuid,uuid,text) to service_role;
revoke all on private.support_actions from public,anon,authenticated;
revoke all on function private.support_event(uuid,text),private.support_assign(),private.support_change(),
 private.support_application(),private.support_payment() from public,anon,authenticated;
