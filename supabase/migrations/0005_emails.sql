-- DEAL SPRINT, part 5: emails for notifications (optional).
-- Sends each notification by email through Resend. It stays off until you add three
-- secrets in Supabase (see "Turn on email" in the README), and the app works without it.
-- An email holds only the notification title and a link, never the message itself.

do $$ begin
  create extension if not exists pg_net;
exception when others then
  raise notice 'pg_net is not available, so emails stay off: %', sqlerrm;
end $$;

create function private.email_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_key text; v_from text; v_site text; v_to text;
begin
  if to_regclass('vault.decrypted_secrets') is null then return null; end if;
  select max(decrypted_secret) filter (where name = 'resend_api_key'),
         max(decrypted_secret) filter (where name = 'email_from'),
         max(decrypted_secret) filter (where name = 'site_url')
    into v_key, v_from, v_site from vault.decrypted_secrets;
  if v_key is null or v_from is null or v_site is null then return null; end if;

  -- Suspended people and the invented demo accounts get no email.
  select email into v_to from public.profiles
    where id = new.user_id and not suspended and email not like '%.test';
  if v_to is null then return null; end if;

  -- A busy conversation sends one email an hour, not one per message, until it is read.
  if new.link <> '' and exists (select 1 from public.notifications
    where user_id = new.user_id and link = new.link and id < new.id
      and read_at is null and created_at > now() - interval '1 hour') then return null; end if;

  perform net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key),
    body := jsonb_build_object('from', v_from, 'to', jsonb_build_array(v_to),
      'subject', regexp_replace(new.title, '\s+', ' ', 'g'),
      'text', new.title || E'\n\nOpen Deal Sprint: ' || rtrim(v_site, '/') || new.link
        || E'\n\nNever send money or bank details because of a message. Do your own checks first.'));
  return null;
exception when others then
  -- A problem with email must never undo the action that caused the notification.
  raise warning 'Notification email not sent: %', sqlerrm;
  return null;
end $$;
revoke execute on function private.email_notification() from public, anon, authenticated;

create trigger email_notification after insert on public.notifications
  for each row execute function private.email_notification();
