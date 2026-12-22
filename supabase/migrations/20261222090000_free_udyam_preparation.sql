-- Change prospective pricing only. Keep completed orders and receipts intact.
update public.services
set service_fee = 0,
    description = 'Free Udyam preparation and review. The applicant completes verification on the official government portal for free.'
where slug in ('udyam', 'udyam-registration');
