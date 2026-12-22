-- Local fixture only, after applying the Bengaluru service area migration.
-- Uses the real draft submission trigger and RPC. Leaves no fixture rows.
begin;
insert into auth.users(id,email) values
('69781d38-1f46-4fbc-a79d-3f29db19c011','area-check@example.invalid');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"69781d38-1f46-4fbc-a79d-3f29db19c011","role":"authenticated"}',true);
insert into public.business_profiles(id,user_id,created_by,legal_name,status,questionnaire)
values ('69781d38-1f46-4fbc-a79d-3f29db19b011','69781d38-1f46-4fbc-a79d-3f29db19c011','69781d38-1f46-4fbc-a79d-3f29db19c011',
  'Local scope fixture','draft','{"application_drafts":{"food":{"status":"draft","answers":{"city":"Mysuru","district":"Mysuru","state":"Karnataka","pincode":"570001","address_confirmed":"Yes"}}}}');
do $$
declare
  business uuid := '69781d38-1f46-4fbc-a79d-3f29db19b011';
begin
  if (select service_fee from public.services where slug='fssai') is distinct from 1999 then
    raise exception 'Unexpected Basic price';
  end if;
  begin
    perform public.submit_application_draft(business,'food');
    raise exception 'Outside Bengaluru submission accepted';
  exception when raise_exception then
    if sqlerrm not like 'RegisterBox FSSAI assistance is available only%' then raise; end if;
  end;
  if exists(select 1 from public.applications where business_id=business) then
    raise exception 'Failed submission left an application';
  end if;
  update public.business_profiles set questionnaire=jsonb_set(questionnaire,'{application_drafts,food,answers}',
    '{"city":"Bangalore","district":"Bengaluru Urban","state":"Karnataka","pincode":"560075","address_confirmed":"Yes"}')
    where id=business;
  perform public.submit_application_draft(business,'food');
  if not exists(select 1 from public.applications where business_id=business) then
    raise exception 'Bengaluru application missing';
  end if;
end $$;
rollback;
