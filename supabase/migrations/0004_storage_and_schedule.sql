-- DEAL SPRINT, part 4 of 4: private document storage and the clean-up schedule.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-documents', 'listing-documents', false, 20971520, array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do nothing;

-- Files live at  <owner id>/<listing id>/<random>-<file name>
create function private.can_edit_file(p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  return split_part(p_name, '/', 1) = auth.uid()::text
    and private.can_edit_documents(split_part(p_name, '/', 2)::uuid);
exception when invalid_text_representation then return false;
end $$;

create function private.can_read_file(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select (split_part(p_name, '/', 1) = (select auth.uid())::text and private.my_role() = 'owner') or exists (
    select 1 from public.listing_documents d where d.path = p_name and private.can_view_documents(d.listing_id))
$$;
revoke execute on function private.can_edit_file(text), private.can_read_file(text) from public, anon;
grant execute on function private.can_edit_file(text), private.can_read_file(text) to authenticated;

create policy "deal documents read" on storage.objects for select to authenticated
  using (bucket_id = 'listing-documents' and private.can_read_file(name));
create policy "deal documents add" on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-documents' and private.can_edit_file(name));
create policy "deal documents remove" on storage.objects for delete to authenticated
  using (bucket_id = 'listing-documents' and private.can_edit_file(name));

-- Every minute, finish sprints whose time ran out while the browser was closed.
-- (The app also does this whenever the investor comes back, so this is a tidy-up.)
do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('close-expired-sprints', '* * * * *', 'select private.close_expired_sprints()');
exception when others then
  raise notice 'pg_cron is not available, skipping the schedule: %', sqlerrm;
end $$;
