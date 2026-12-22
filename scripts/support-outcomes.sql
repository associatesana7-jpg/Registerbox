-- Read-only, after both migrations. Use complete local days, by cohort.
-- Replace the end_day below to compare identical windows after launch.
with bounds as (select (now() at time zone 'Asia/Kolkata')::date end_day),
leads as (
 select created_at,service_key,qualified_at from public.website_callback_leads
), orders as (
 select o.created_at,o.package_id,o.status,c.responded_at,c.satisfaction
 from public.service_checkout_orders o left join private.support_cases c on c.checkout=o.id
 where o.provider_mode='live'
), cohorts as (
 select end_day-28 as start_day,end_day from bounds
 union all select end_day-56,end_day-28 from bounds
)
select start_day, end_day-1 last_day, 'callback' as kind, service_key as service,
 count(*) as total, count(qualified_at) as qualified_or_paid,
 round(100.0*count(qualified_at)/count(*),1) as percent, null::bigint as replied,
 null::bigint as ratings, null::numeric as average_rating
from cohorts join leads on (created_at at time zone 'Asia/Kolkata')::date between start_day and end_day-1
group by 1,2,4
union all
select start_day,end_day-1,'checkout',package_id,count(*),count(*) filter(where status='paid'),
 round(100.0*count(*) filter(where status='paid')/count(*),1),count(responded_at),count(satisfaction),
 round(avg(satisfaction),2)
from cohorts join orders on (created_at at time zone 'Asia/Kolkata')::date between start_day and end_day-1
group by 1,2,4 order by 1,3,4;
