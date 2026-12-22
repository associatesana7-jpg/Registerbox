-- Run after confirming an eligible roster and a successful Resend probe.
-- No persistent worker credential is embedded in the schedule.
do $setup$
begin
 if not exists(select from private.support_available) then raise exception 'No active coordinator'; end if;
 perform cron.schedule('registerbox-paid-support','* * * * *',
   $job$select private.invoke_support_worker('qbubmmwtycupfqbbmqpu');$job$);
 update private.support_settings set email_ready=true;
end
$setup$;
