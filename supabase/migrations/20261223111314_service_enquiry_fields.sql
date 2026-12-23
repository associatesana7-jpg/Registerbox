-- Match the fields used by public-lead-intake v2 on new installations.
alter table public.website_callback_leads
  add column if not exists message text check (char_length(message) <= 700),
  add column if not exists email text,
  add column if not exists business_name text,
  add column if not exists package_name text;
