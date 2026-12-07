-- Keep the prayer intake workflow inside L&F: alert active admins when a
-- member request or public visitor request is submitted. Notifications do
-- not include prayer text, so private details stay behind the admin screen.
do $migration$
begin
  if to_regclass('public.prayer_requests') is null
     or to_regclass('public.profiles') is null
     or to_regclass('public.notifications') is null then
    raise notice 'Skipping prayer intake alerts: required tables are not present.';
    return;
  end if;

  execute $function$
    create or replace function public.notify_admins_of_prayer_request()
    returns trigger
    language plpgsql
    security definer
    set search_path = ''
    as $body$
    begin
      insert into public.notifications (
        user_id, type, title, body, link, prayer_request_id, push_status
      )
      select
        prof.id,
        'prayer_request_received',
        'A prayer request is ready for care',
        'A new prayer request was submitted. Open Prayer Care to review it privately.',
        '/admin/prayer-care',
        new.id,
        'pending'
      from public.profiles prof
      where prof.role = 'admin'
        and prof.is_active is true
        and prof.id is distinct from new.user_id;

      return new;
    end;
    $body$
  $function$;

  execute 'drop trigger if exists prayer_request_admin_alert on public.prayer_requests';
  execute $trigger$
    create trigger prayer_request_admin_alert
    after insert on public.prayer_requests
    for each row execute function public.notify_admins_of_prayer_request()
  $trigger$;
end;
$migration$;
