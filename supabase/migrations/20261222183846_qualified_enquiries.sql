alter table public.website_callback_leads
 drop constraint website_callback_leads_status_check,
 add constraint website_callback_leads_status_check check(status in ('new','contacted','qualified','closed')),
 add column qualified_at timestamptz;
-- Preserve first qualification when a qualified enquiry subsequently closes.
create function private.record_lead_qualification() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='qualified' then new.qualified_at=coalesce(old.qualified_at,now());
 elsif new.status in ('new','contacted') then new.qualified_at=null;
 end if;
 return new;
end $$;
create trigger lead_qualification before update of status on public.website_callback_leads
 for each row execute function private.record_lead_qualification();
revoke all on function private.record_lead_qualification() from public,anon,authenticated;
