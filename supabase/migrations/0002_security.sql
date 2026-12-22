-- DEAL SPRINT, part 2 of 4: who can see and change what.
-- Row-level security (RLS) means the database checks every row itself,
-- so a bug in a web page cannot leak someone else's data.

-- Role of the signed-in person. Suspended people have no role, so they lose all access.
create function private.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid()) and not suspended
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() = 'admin', false)
$$;

create function private.owns_listing(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() = 'owner', false) and exists (
    select 1 from public.listings where id = p_listing and owner_id = (select auth.uid()))
$$;

-- Card level: listings dealt to this investor in a sprint they have started.
create function private.can_view_listing(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or private.owns_listing(p_listing) or (
    coalesce(private.my_role() = 'investor', false) and exists (
      select 1 from public.weekly_allocations a
      join public.weekly_sessions s on s.id = a.session_id
      join public.listings l on l.id = a.listing_id
      where a.listing_id = p_listing and s.investor_id = (select auth.uid()) and l.status = 'approved'))
$$;

-- Detail level: only after the investor's sprint is over and they shortlisted it.
create function private.can_view_details(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or private.owns_listing(p_listing) or (
    coalesce(private.my_role() = 'investor', false) and exists (
      select 1 from public.investor_selections x
      join public.weekly_sessions s on s.id = x.session_id
      join public.listings l on l.id = x.listing_id
      where x.listing_id = p_listing and s.investor_id = (select auth.uid())
        and l.status = 'approved' and s.submitted_at is not null))
$$;

-- Documents: additionally, the owner must have shared them with this investor.
create function private.can_view_documents(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or private.owns_listing(p_listing) or (
    private.can_view_details(p_listing) and exists (
      select 1 from public.inquiries
      where listing_id = p_listing and investor_id = (select auth.uid()) and documents_shared))
$$;

create function private.can_edit_documents(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.owns_listing(p_listing) and exists (
    select 1 from public.listings where id = p_listing and status in ('draft', 'pending', 'rejected'))
$$;

create function private.in_inquiry(p_inquiry uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or exists (
    select 1 from public.inquiries i join public.listings l on l.id = i.listing_id
    where i.id = p_inquiry and private.my_role() is not null
      and (select auth.uid()) in (i.investor_id, l.owner_id))
$$;

-- Start from "nobody can do anything", then open only what is needed.
revoke all on all tables in schema public from anon, authenticated;
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
alter table private.rate_events enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant select on all tables in schema public to authenticated;

-- The only direct writes. Everything else goes through the checked functions in part 3.
grant update (full_name) on public.profiles to authenticated;
grant update (bio, location) on public.investor_profiles to authenticated;
grant update (opportunity_types, categories, regions, stages, risk, budget_max, interests, updated_at)
  on public.investor_preferences to authenticated;
grant update (company_name, bio, website) on public.owner_profiles to authenticated;
grant update (status, note) on public.saved_opportunities to authenticated;
grant insert (investor_id, listing_id), delete on public.saved_opportunities to authenticated;
grant insert (listing_id, kind, file_name, path, size_bytes), delete on public.listing_documents to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant insert (listing_id, session_id, model, content) on public.ai_reports to authenticated;

-- Reading
create policy read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));
create policy read on public.investor_profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy read on public.investor_preferences for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy read on public.owner_profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy read on public.listings for select to authenticated using (private.can_view_listing(id));
create policy read on public.listing_details for select to authenticated using (private.can_view_details(listing_id));
create policy read on public.listing_contacts for select to authenticated
  using (private.owns_listing(listing_id) or (select private.is_admin()));
create policy read on public.listing_documents for select to authenticated using (private.can_view_documents(listing_id));
create policy read on public.weekly_sessions for select to authenticated
  using (investor_id = (select auth.uid()) or (select private.is_admin()));
create policy read on public.weekly_allocations for select to authenticated
  using (exists (select 1 from public.weekly_sessions s where s.id = session_id));
create policy read on public.investor_selections for select to authenticated
  using (exists (select 1 from public.weekly_sessions s where s.id = session_id));
create policy read on public.saved_opportunities for select to authenticated
  using (investor_id = (select auth.uid()) or (select private.is_admin()));
create policy read on public.inquiries for select to authenticated using (private.in_inquiry(id));
create policy read on public.inquiry_messages for select to authenticated using (private.in_inquiry(inquiry_id));
create policy read on public.verification_records for select to authenticated
  using (owner_id = (select auth.uid()) or (select private.is_admin()));
create policy read on public.subscriptions for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy read on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy read on public.ai_reports for select to authenticated using (user_id = (select auth.uid()));
create policy read on public.audit_logs for select to authenticated using ((select private.is_admin()));

-- Writing
create policy edit on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select private.my_role()) is not null);
create policy edit on public.investor_profiles for update to authenticated
  using (user_id = (select auth.uid()) and (select private.my_role()) = 'investor');
create policy edit on public.investor_preferences for update to authenticated
  using (user_id = (select auth.uid()) and (select private.my_role()) = 'investor');
create policy edit on public.owner_profiles for update to authenticated
  using (user_id = (select auth.uid()) and (select private.my_role()) = 'owner');
create policy add on public.saved_opportunities for insert to authenticated
  with check (investor_id = (select auth.uid()) and (select private.my_role()) = 'investor'
    and private.can_view_listing(listing_id));
create policy edit on public.saved_opportunities for update to authenticated
  using (investor_id = (select auth.uid()) and (select private.my_role()) = 'investor');
create policy remove on public.saved_opportunities for delete to authenticated
  using (investor_id = (select auth.uid()) and (select private.my_role()) = 'investor');
create policy add on public.listing_documents for insert to authenticated
  with check (private.can_edit_documents(listing_id)
    and path like (select auth.uid())::text || '/' || listing_id::text || '/%');
create policy remove on public.listing_documents for delete to authenticated
  using (private.can_edit_documents(listing_id));
create policy edit on public.notifications for update to authenticated using (user_id = (select auth.uid()));
create policy add on public.ai_reports for insert to authenticated
  with check (user_id = (select auth.uid()) and (
    (listing_id is not null and private.can_view_details(listing_id)) or
    (session_id is not null and exists (select 1 from public.weekly_sessions s
      where s.id = session_id and s.investor_id = (select auth.uid())))));
