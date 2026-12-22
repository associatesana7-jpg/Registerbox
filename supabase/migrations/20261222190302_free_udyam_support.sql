-- Keep existing support keys stable. A case links to exactly one source.
-- No checkout, receipt or payment event is created for Udyam.
alter table private.support_cases
 add column paid_order uuid unique references public.service_checkout_orders(id) on delete cascade,
 add column udyam_application uuid unique references public.applications(id) on delete cascade,
 add column applicant uuid references auth.users(id) on delete cascade;
update private.support_cases set paid_order=checkout;
alter table private.support_cases
 drop constraint support_cases_checkout_fkey,
 add constraint support_source_check check (
 (paid_order is not null and paid_order=checkout and udyam_application is null and applicant is null)
 or (paid_order is null and udyam_application is not null and applicant is not null)
 );
create index support_applicant_idx on private.support_cases(applicant) where applicant is not null;

create view private.support_sources as
 select o.id,o.user_id,o.business_id,o.application_id,o.package_title,o.provider_mode,
        o.paid_at as opened_at,null::text as application_number
 from public.service_checkout_orders o where o.status='paid'
 union all
 select c.checkout,c.applicant,a.business_id,a.id,'Udyam preparation · Free', 'udyam',
        a.created_at,a.application_number
 from private.support_cases c join public.applications a on a.id=c.udyam_application
 join public.business_profiles b on b.id=a.business_id and b.user_id=c.applicant
 join public.services s on s.id=a.service_id and s.slug in ('udyam','udyam-registration')
 where a.deleted_at is null and b.deleted_at is null;
revoke all on private.support_sources from public,anon,authenticated;

create or replace function private.sync_udyam_coordinator() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 update public.applications set assigned_staff_id=new.coordinator
 where id=new.udyam_application and assigned_staff_id is distinct from new.coordinator;
 return new;
end $$;
create trigger sync_udyam_coordinator after insert or update of coordinator on private.support_cases
 for each row when(new.udyam_application is not null) execute function private.sync_udyam_coordinator();

create or replace function private.support_payment() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into private.support_cases(checkout,paid_order) values(new.id,new.id) on conflict do nothing;
 if found then perform private.support_event(new.id,'Payment confirmed'); end if;
 return new;
end $$;

create or replace function private.support_assign() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.coordinator is null then
   select r.staff into new.coordinator from private.support_available r
   left join public.service_checkout_orders o on o.id=new.checkout
   left join public.applications a on a.id=coalesce(new.udyam_application,o.application_id)
   order by (r.staff=a.assigned_staff_id) desc nulls last,
   (select count(*) from private.support_cases c where c.coordinator=r.staff and c.stage not in ('Closed','Completed')),r.staff limit 1;
 elsif not exists(select from private.support_available where staff=new.coordinator) then
   raise exception 'Unavailable coordinator';
 end if;
 return new;
end $$;

create or replace function private.support_event(target uuid, message text) returns void
language plpgsql set search_path='' as $$
declare eid bigint;
begin
 insert into private.support_history(checkout,label) values(target,message) returning id into eid;
 insert into public.notification_runs(user_id,business_id,template_key,channel,payload,dedupe_key)
 select o.user_id,o.business_id,'paid_support_v1',ch,jsonb_build_object('event',eid),
 'paid-support:'||eid||':'||ch
 from private.support_sources o cross join private.support_settings s
 left join private.support_preferences p on p.customer=o.user_id
 cross join (values('email'),('whatsapp')) channels(ch)
 where o.id=target and o.provider_mode in ('live','udyam') and
 ((ch='email' and s.email_ready and coalesce(p.email_enabled,true)) or
 (ch='whatsapp' and o.provider_mode='live' and s.whatsapp_number is not null and p.phone is not null));
end $$;

create or replace function private.support_application() returns trigger language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 select o.id into target from private.support_sources o join private.support_cases c on c.checkout=o.id
 where o.application_id=new.id and o.business_id=new.business_id;
 if found then
   perform private.support_event(target,case when new.certificate_document_id is not null and
    old.certificate_document_id is distinct from new.certificate_document_id then 'Certificate linked'
    else 'Application: '||lower(replace(new.status,'_',' ')) end);
 end if;
 return new;
end $$;

create or replace function public.my_paid_support(action text default 'read', target uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); token uuid;
begin
 if me is null then raise exception 'Sign in first'; end if;
 if action ~ '^rate_[1-5]$' then
   update private.support_cases c set satisfaction=right(action,1)::smallint, rated_at=now()
    from private.support_sources o where o.id=c.checkout and o.id=target and o.user_id=me
    and c.responded_at is not null and c.requested_at is null;
 elsif action='follow' then
   update private.support_cases c set requested_at=now()
    from private.support_sources o where o.id=c.checkout and o.id=target and o.user_id=me and c.requested_at is null;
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
 'ref',coalesce(o.application_number,left(c.reference::text,13)),'owner',r.public_name,'pending',c.requested_at,'responded',c.responded_at,'rating',c.satisfaction,
 'status',a.status,'stage',c.stage,
 'history',(select jsonb_agg(h order by h.id desc) from
 (select id,label,recorded_at from private.support_history where checkout=o.id order by id desc limit 10) h)
 ) order by o.opened_at desc)
 from private.support_sources o join private.support_cases c on c.checkout=o.id
 left join private.support_available r on r.staff=c.coordinator
 left join public.applications a on a.id=o.application_id and a.business_id=o.business_id and a.deleted_at is null
 where o.user_id=me),'[]'::jsonb))
 from auth.users u cross join private.support_settings s left join private.support_preferences p on p.customer=u.id where u.id=me);
end $$;

create or replace function public.claim_paid_update() returns jsonb
language plpgsql security definer set search_path='' as $$
declare job public.notification_runs; recipient text; message text; ref text; kind text; contact_name text;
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
 h.label,coalesce(o.application_number,left(c.reference::text,13))
 , o.provider_mode,(select public_name from private.support_available where staff=c.coordinator)
 into recipient,message,ref,kind,contact_name
 from private.support_history h join private.support_cases c using(checkout)
 join private.support_sources o on o.id=h.checkout join auth.users u on u.id=o.user_id
 cross join private.support_settings s left join private.support_preferences p on p.customer=u.id
 where h.id=(job.payload->>'event')::bigint and o.provider_mode in ('live','udyam')
 and o.user_id=job.user_id and job.created_at>now()-interval '24 hours';
 if recipient is null then
   update public.notification_runs set status='cancelled' where id=job.id;
   return '{"skip":true}'::jsonb;
 end if;
 update public.notification_runs set status='processing',attempts=attempts+1,updated_at=now() where id=job.id;
 return jsonb_build_object('id',job.id,'recipient',recipient,'channel',job.channel,'label',message,'ref',ref,'attempt',job.attempts+1,'udyam',kind='udyam','coordinator',contact_name);
end $$;

create or replace function public.paid_support_queue(page_start int) returns table(
 id uuid, ref text, package text, business uuid, owner_name text, stage text,
 requested timestamptz, linked boolean, mode text, paid timestamptz)
language sql security definer set search_path='' as $$
 select o.id,coalesce(o.application_number,left(c.reference::text,13)),o.package_title,o.business_id,r.public_name,c.stage,
 c.requested_at,o.application_id is not null,o.provider_mode,o.opened_at
 from private.support_cases c join private.support_sources o on o.id=c.checkout
 left join private.support_available r on r.staff=c.coordinator
 order by c.requested_at nulls last,o.opened_at desc,o.id limit 100 offset page_start
$$;

create or replace function public.handle_paid_support(actor_id uuid, target uuid, operation text) returns boolean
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
 from private.support_sources o where c.checkout=target and o.id=target and
 ((operation='claim' and not exists(select from private.support_available where staff=c.coordinator))
 or (c.coordinator=actor_id and ((is_reply and c.requested_at is not null)
 or (o.application_id is null and is_stage))));
 if not found then return false; end if;
 insert into private.support_actions(actor,checkout,operation) values(actor_id,target,operation);
 return true;
end $$;

-- Only the submitted draft linked to this business and real free application qualifies.
create view private.udyam_intakes as
 select a.id, a.business_id, b.user_id, a.created_at
 from public.applications a join public.business_profiles b on b.id=a.business_id
 join public.services s on s.id=a.service_id
 where s.slug in ('udyam','udyam-registration') and s.service_fee=0
 and a.deleted_at is null and b.deleted_at is null and a.status='READY_FOR_REVIEW'
 and a.submission_mode='HUMAN_ASSISTED' and a.application_number ~ '^RB-[0-9]{8}-[A-F0-9]{8}$'
 and b.questionnaire#>>'{application_drafts,udyam,status}'='submitted_to_registerbox'
 and b.questionnaire#>>'{application_drafts,udyam,application_id}'=a.id::text
 and not exists(select from public.service_checkout_orders o where o.application_id=a.id and o.status='paid');
revoke all on private.udyam_intakes from public,anon,authenticated;

create unique index support_udyam_ack_once on private.support_history(checkout)
 where label='Udyam application received';
create function private.acknowledge_udyam(app_id uuid) returns boolean language plpgsql
 security invoker set search_path='' as $$
declare case_id uuid;
begin
 select c.checkout into case_id from private.support_cases c join private.udyam_intakes i
 on i.id=c.udyam_application and i.user_id=c.applicant where i.id=app_id for update of c;
 if not found or exists(select from private.support_history where checkout=case_id and label='Udyam application received')
 then return false; end if;
 perform private.support_event(case_id,'Udyam application received');
 return true;
end $$;
create function private.start_udyam_support() returns trigger language plpgsql security definer set search_path='' as $$
declare linked uuid;
begin
 insert into private.support_cases(checkout,udyam_application,applicant,stage)
 select gen_random_uuid(),id,user_id,'Team review' from private.udyam_intakes
 where business_id=new.id and user_id=new.user_id and (auth.uid() is null or auth.uid()=new.user_id)
 on conflict(udyam_application) do nothing returning udyam_application into linked;
 if found then perform private.acknowledge_udyam(linked); end if;
 return new;
end $$;
revoke all on function private.sync_udyam_coordinator(),private.start_udyam_support(),private.acknowledge_udyam(uuid)
 from public,anon,authenticated;
create trigger submitted_udyam_support after update of questionnaire on public.business_profiles
 for each row when (new.questionnaire#>>'{application_drafts,udyam,status}'='submitted_to_registerbox'
 and new.questionnaire#>'{application_drafts,udyam}' is distinct from old.questionnaire#>'{application_drafts,udyam}')
 execute function private.start_udyam_support();

-- Older outstanding applications join the queue without bulk email.
with added as (
 insert into private.support_cases(checkout,udyam_application,applicant,stage)
 select gen_random_uuid(),id,user_id,'Team review' from private.udyam_intakes
 on conflict(udyam_application) do nothing returning checkout,udyam_application
)
insert into private.support_history(checkout,label,recorded_at)
 select added.checkout,'Submitted to RegisterBox for review',a.created_at
 from added join public.applications a on a.id=added.udyam_application;
