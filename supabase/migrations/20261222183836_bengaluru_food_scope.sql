-- Prospective fees in rupees. Order amounts and receipts remain in paise and unchanged.
update public.services
set service_fee = 1999,
    description = 'Bengaluru only. One eligible new FSSAI Basic Registration includes the first annual government fee. State and Central licences require a quote.'
where slug in ('fssai', 'fssai-licence');

-- submit_application_draft writes the submitted state in the same transaction as
-- the application insert. Reject out-of-area submissions without blocking draft saves.
create or replace function public.check_food_submission_area()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  food jsonb := new.questionnaire #> '{application_drafts,food}';
  a jsonb := food->'answers';
begin
  if food->>'status' = 'submitted_to_registerbox'
     and food is distinct from (old.questionnaire #> '{application_drafts,food}')
     and not coalesce(
       a->>'address_confirmed' = 'Yes'
       and lower(trim(a->>'state')) = 'karnataka'
       and lower(trim(a->>'city')) ~ '^(bangalore|bengaluru)( city)?$'
       and lower(trim(a->>'district')) ~ '^(bangalore|bengaluru)( urban| city)?$'
       and trim(a->>'pincode') ~ '^5[689][0-9]{4}$', false)
  then
    raise exception 'RegisterBox FSSAI assistance is available only for confirmed Bengaluru premises.';
  end if;
  return new;
end;
$$;
revoke execute on function public.check_food_submission_area() from public, anon, authenticated;
create trigger check_food_submission_area before update of questionnaire on public.business_profiles
for each row execute function public.check_food_submission_area();
