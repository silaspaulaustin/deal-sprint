-- DEAL SPRINT, part 3 of 4: the business rules.
-- These run inside the database, so nobody can skip them from a browser.

create function private.require_role(p_role text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if private.my_role() is distinct from p_role then
    raise exception 'You do not have access to this action.' using errcode = '42501';
  end if;
  return auth.uid();
end $$;

create function private.audit(p_action text, p_entity uuid, p_detail jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_logs (actor_id, action, entity_id, detail) values (auth.uid(), p_action, p_entity, p_detail)
$$;

create function private.notify(p_user uuid, p_title text, p_link text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, link) values (p_user, p_title, p_link)
$$;

create function private.rate_limit(p_action text, p_max integer, p_window interval) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || p_action, 0));
  delete from private.rate_events where user_id = auth.uid() and action = p_action and at < now() - p_window;
  if (select count(*) from private.rate_events where user_id = auth.uid() and action = p_action) >= p_max then
    raise exception 'You have reached the limit for this action. Try again later.';
  end if;
  insert into private.rate_events (user_id, action) values (auth.uid(), p_action);
end $$;

-- New sign-ups. Anyone asking to be "admin" becomes an investor instead.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_role text := case when new.raw_user_meta_data ->> 'role' = 'owner' then 'owner' else 'investor' end;
begin
  insert into public.profiles (id, role, full_name, email)
  values (new.id, v_role, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120), new.email);
  if v_role = 'owner' then
    insert into public.owner_profiles (user_id) values (new.id);
  else
    insert into public.investor_profiles (user_id) values (new.id);
    insert into public.investor_preferences (user_id) values (new.id);
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- A verified badge belongs to the checked company, so renaming it removes the badge.
create function private.reset_owner_badge() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.company_name is distinct from old.company_name and new.verified and old.verified then
    new.verified := false; new.verified_at := null;
  end if;
  return new;
end $$;
create trigger reset_owner_badge before update on public.owner_profiles
  for each row execute function private.reset_owner_badge();

------------------------------------------------------------------ matching

create function private.current_week() returns date
language sql stable set search_path = '' as $$
  select date_trunc('week', now() at time zone 'utc')::date
$$;

-- Approved, current, affordable listings this investor has never been shown, best match first.
create function private.match_listings(p_investor uuid)
returns table (listing_id uuid, score integer, priority boolean, approved_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select l.id,
    (case when l.category = any (p.categories) then 35 else 0 end
     + case when l.opportunity_type = any (p.opportunity_types) then 20 else 0 end
     + case when l.region = any (p.regions) then 15 else 0 end
     + case when l.stage = any (p.stages) then 15 else 0 end
     + case when l.risk_level = p.risk then 15 else 0 end)::integer,
    l.distribution = 'priority', l.approved_at
  from public.listings l
  join public.profiles o on o.id = l.owner_id and not o.suspended
  join public.investor_preferences p on p.user_id = p_investor
  where l.status = 'approved' and l.distribution <> 'paused'
    and (l.expires_at is null or l.expires_at > now())
    and (p.budget_max is null or coalesce(l.min_investment, 0) <= p.budget_max)
    and not exists (
      select 1 from public.weekly_allocations a join public.weekly_sessions s on s.id = a.session_id
      where a.listing_id = l.id and s.investor_id = p_investor)
$$;

------------------------------------------------------------------ the 40-10-3 sprint

create function private.finish_sprint(p_session uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.weekly_sessions; r record;
begin
  update public.weekly_sessions
    set submit_reason = p_reason,
        submitted_at = case when p_reason = 'timeout' then ends_at else clock_timestamp() end
    where id = p_session and submitted_at is null returning * into s;
  if not found then return; end if;
  insert into public.saved_opportunities (investor_id, listing_id)
    select s.investor_id, listing_id from public.investor_selections where session_id = p_session
    on conflict do nothing;
  for r in select l.id, l.owner_id, l.name from public.investor_selections x
    join public.listings l on l.id = x.listing_id where x.session_id = p_session loop
    perform private.notify(r.owner_id, 'An investor shortlisted ' || r.name, '/owner/listings/' || r.id);
  end loop;
  perform private.audit('sprint.submitted', p_session, jsonb_build_object('reason', p_reason));
end $$;

-- Finishes every sprint whose time ran out, even if the browser was closed.
create function private.close_expired_sprints() returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; n integer := 0;
begin
  for r in select id from public.weekly_sessions
    where submitted_at is null and ends_at <= clock_timestamp() for update skip locked loop
    perform private.finish_sprint(r.id, 'timeout'); n := n + 1;
  end loop;
  return n;
end $$;

create function private.session_json(p_session uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(s) || jsonb_build_object(
    'server_now', clock_timestamp(),
    'picks', (select coalesce(jsonb_agg(listing_id order by slot), '[]') from public.investor_selections where session_id = s.id),
    'reviewed', (select coalesce(jsonb_agg(listing_id), '[]') from public.weekly_allocations where session_id = s.id and reviewed_at is not null))
  from public.weekly_sessions s where s.id = p_session
$$;

create function public.sprint_overview() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_role('investor'); v_id uuid; r record;
begin
  for r in select id from public.weekly_sessions
    where investor_id = v_me and submitted_at is null and ends_at <= clock_timestamp() for update loop
    perform private.finish_sprint(r.id, 'timeout');
  end loop;
  select id into v_id from public.weekly_sessions where investor_id = v_me and week_start = private.current_week();
  return jsonb_build_object(
    'week_start', private.current_week(), 'next_week_start', private.current_week() + 7,
    'available', least(40, (select count(*) from private.match_listings(v_me))),
    'session', case when v_id is null then null else private.session_json(v_id) end);
end $$;

create function public.start_sprint() returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_role('investor'); v_id uuid; n integer; v_now timestamptz := clock_timestamp();
begin
  insert into public.weekly_sessions (investor_id, week_start, started_at, ends_at)
    values (v_me, private.current_week(), v_now, v_now + interval '10 minutes')
    on conflict (investor_id, week_start) do nothing returning id into v_id;
  if v_id is null then -- already started this week (second tab, double click): reuse it
    return (select id from public.weekly_sessions where investor_id = v_me and week_start = private.current_week());
  end if;
  insert into public.weekly_allocations (session_id, listing_id, position, score)
    select v_id, listing_id, row_number() over (order by priority desc, score desc, approved_at desc, listing_id), score
    from private.match_listings(v_me) order by priority desc, score desc, approved_at desc, listing_id limit 40;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'There are no new opportunities for you this week.'; end if;
  update public.weekly_sessions set listing_count = n where id = v_id;
  perform private.audit('sprint.started', v_id, jsonb_build_object('listings', n));
  return v_id;
end $$;

create function private.lock_my_sprint(p_session uuid) returns public.weekly_sessions
language plpgsql security definer set search_path = '' as $$
declare s public.weekly_sessions;
begin
  select * into s from public.weekly_sessions
    where id = p_session and investor_id = private.require_role('investor') for update;
  if not found then raise exception 'Sprint not found.' using errcode = '42501'; end if;
  return s;
end $$;

-- Autosave: replaces the current picks with this list.
create function public.save_picks(p_session uuid, p_listing_ids uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare s public.weekly_sessions := private.lock_my_sprint(p_session); n integer := coalesce(cardinality(p_listing_ids), 0);
begin
  if s.submitted_at is not null then raise exception 'This sprint has already been submitted.'; end if;
  if clock_timestamp() >= s.ends_at then raise exception 'Time is up. Your last saved picks were kept.'; end if;
  if n > 3 then raise exception 'You can pick up to 3 opportunities.'; end if;
  if n <> (select count(distinct x) from unnest(p_listing_ids) x) then raise exception 'Each pick must be different.'; end if;
  if exists (select 1 from unnest(p_listing_ids) x where not exists (
    select 1 from public.weekly_allocations where session_id = p_session and listing_id = x)) then
    raise exception 'That opportunity is not in this week''s set.';
  end if;
  delete from public.investor_selections where session_id = p_session;
  insert into public.investor_selections (session_id, listing_id, slot)
    select p_session, x, i from unnest(p_listing_ids) with ordinality as t (x, i);
  return n;
end $$;

create function public.mark_reviewed(p_session uuid, p_listing_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.weekly_sessions := private.lock_my_sprint(p_session);
begin
  if s.submitted_at is not null or clock_timestamp() >= s.ends_at then return; end if;
  update public.weekly_allocations set reviewed_at = clock_timestamp()
    where session_id = p_session and listing_id = any (p_listing_ids) and reviewed_at is null;
end $$;

create function public.submit_sprint(p_session uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.weekly_sessions := private.lock_my_sprint(p_session);
begin
  if s.submitted_at is null then
    if clock_timestamp() >= s.ends_at then
      perform private.finish_sprint(p_session, 'timeout');
    elsif (select count(*) from public.investor_selections where session_id = p_session) = 3 then
      perform private.finish_sprint(p_session, 'manual');
    else
      raise exception 'Pick exactly 3 opportunities to submit early.';
    end if;
  end if;
  return private.session_json(p_session);
end $$;

------------------------------------------------------------------ reading listings

-- Listing cards plus the owner's verification badge, limited to what the caller may see.
create function public.listing_cards(p_ids uuid[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(l) - 'review_note' - 'distribution' || jsonb_build_object(
    'company_name', o.company_name, 'owner_verified', o.verified,
    'document_count', (select count(*) from public.listing_documents d where d.listing_id = l.id))
    order by array_position(p_ids, l.id)), '[]')
  from public.listings l join public.owner_profiles o on o.user_id = l.owner_id
  where l.id = any (p_ids) and private.can_view_listing(l.id)
$$;

-- A teaser for the dashboard. No amounts or details, so it can't be used to work ahead of the timer.
create function public.recent_listings() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
    select name, category, region, approved_at from public.listings
    where status = 'approved' and private.my_role() is not null and (expires_at is null or expires_at > now())
    order by approved_at desc limit 5) t
$$;

------------------------------------------------------------------ listing owners

create function public.save_listing(p_id uuid, p_data jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_role('owner');
  old public.listings; n public.listings; d public.listing_details; c public.listing_contacts; v_id uuid := p_id;
begin
  if p_id is not null then
    select * into old from public.listings where id = p_id and owner_id = v_me for update;
    if not found then raise exception 'Listing not found.' using errcode = '42501'; end if;
    if old.status = 'removed' then raise exception 'This listing was removed by an administrator.'; end if;
  else
    perform private.rate_limit('listing.create', 20, interval '1 day');
    v_id := gen_random_uuid();
  end if;
  n := jsonb_populate_record(null::public.listings, p_data);
  d := jsonb_populate_record(null::public.listing_details, p_data);
  c := jsonb_populate_record(null::public.listing_contacts, p_data);
  insert into public.listings as l (id, owner_id, name, opportunity_type, category, summary, proposition, risks,
      funding_amount, min_investment, city, region, stage, risk_level, annual_revenue)
    values (v_id, v_me, n.name, n.opportunity_type, n.category, coalesce(n.summary, ''), coalesce(n.proposition, ''),
      coalesce(n.risks, ''), n.funding_amount, n.min_investment, coalesce(n.city, ''), coalesce(n.region, ''),
      coalesce(n.stage, ''), coalesce(n.risk_level, 'medium'), n.annual_revenue)
    on conflict (id) do update set
      name = excluded.name, opportunity_type = excluded.opportunity_type, category = excluded.category,
      summary = excluded.summary, proposition = excluded.proposition, risks = excluded.risks,
      funding_amount = excluded.funding_amount, min_investment = excluded.min_investment, city = excluded.city,
      region = excluded.region, stage = excluded.stage, risk_level = excluded.risk_level,
      annual_revenue = excluded.annual_revenue,
      revenue_verified = l.revenue_verified and l.annual_revenue is not distinct from excluded.annual_revenue,
      -- Any edit needs a fresh review, so approved text can't be swapped for something else.
      status = case when l.status = 'pending' then 'pending' else 'draft' end,
      updated_at = clock_timestamp();
  insert into public.listing_details values (v_id, coalesce(d.description, ''), coalesce(d.use_of_funds, ''),
      coalesce(d.growth_plan, ''), coalesce(d.ownership, ''), d.valuation, d.projected_revenue)
    on conflict (listing_id) do update set
      description = excluded.description, use_of_funds = excluded.use_of_funds, growth_plan = excluded.growth_plan,
      ownership = excluded.ownership, valuation = excluded.valuation, projected_revenue = excluded.projected_revenue;
  insert into public.listing_contacts values (v_id, coalesce(c.contact_name, ''), coalesce(c.contact_email, ''))
    on conflict (listing_id) do update set contact_name = excluded.contact_name, contact_email = excluded.contact_email;
  perform private.audit('listing.saved', v_id);
  return v_id;
end $$;

create function private.missing_fields(p_id uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select array_remove(array[
    case when l.summary = '' then 'short description' end,
    case when l.proposition = '' then 'investment proposition' end,
    case when l.risks = '' then 'potential risks' end,
    case when l.funding_amount is null then 'funding amount' end,
    case when l.city = '' then 'city' end,
    case when l.region = '' then 'region' end,
    case when l.stage = '' then 'stage' end,
    case when d.description = '' then 'full description' end,
    case when d.use_of_funds = '' then 'use of funds' end,
    case when d.ownership = '' then 'ownership' end,
    case when c.contact_name = '' or c.contact_email = '' then 'contact details' end,
    case when not exists (select 1 from public.listing_documents x where x.listing_id = l.id) then 'at least one document' end
  ], null)
  from public.listings l join public.listing_details d on d.listing_id = l.id
  join public.listing_contacts c on c.listing_id = l.id where l.id = p_id
$$;

create function public.submit_listing(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_role('owner'); v_missing text[];
begin
  perform 1 from public.listings where id = p_id and owner_id = v_me and status in ('draft', 'rejected') for update;
  if not found then raise exception 'This listing can''t be sent for review right now.'; end if;
  if (select company_name from public.owner_profiles where user_id = v_me) = '' then
    raise exception 'Add your company name in your profile first.';
  end if;
  v_missing := private.missing_fields(p_id);
  if cardinality(v_missing) > 0 then
    raise exception 'Still needed: %.', array_to_string(v_missing, ', ');
  end if;
  update public.listings set status = 'pending', review_note = '', updated_at = clock_timestamp() where id = p_id;
  perform private.audit('listing.submitted', p_id);
end $$;

create function public.my_listing_stats() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(l.id, jsonb_build_object(
    'views', (select count(*) from public.weekly_allocations a where a.listing_id = l.id and a.reviewed_at is not null),
    'picks', (select count(*) from public.investor_selections x join public.weekly_sessions s on s.id = x.session_id
              where x.listing_id = l.id and s.submitted_at is not null),
    'inquiries', (select count(*) from public.inquiries i where i.listing_id = l.id))), '{}')
  from public.listings l where l.owner_id = (select auth.uid()) and private.my_role() = 'owner'
$$;

------------------------------------------------------------------ investor and owner conversations

create function public.open_inquiry(p_listing uuid, p_kind text, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_role('investor'); v_id uuid; l record;
begin
  if not private.can_view_details(p_listing) then
    raise exception 'You can contact owners of opportunities you shortlisted.' using errcode = '42501';
  end if;
  select x.owner_id, x.name, o.verified into l from public.listings x
    join public.owner_profiles o on o.user_id = x.owner_id where x.id = p_listing;
  if not l.verified then raise exception 'This owner has not been verified yet, so messages are closed.'; end if;
  perform private.rate_limit('inquiry.message', 40, interval '1 day');
  insert into public.inquiries (listing_id, investor_id) values (p_listing, v_me)
    on conflict (listing_id, investor_id) do update set last_message_at = now() returning id into v_id;
  insert into public.inquiry_messages (inquiry_id, sender_id, kind, body) values (v_id, v_me, p_kind, trim(p_body));
  update public.saved_opportunities set status = 'in_contact'
    where investor_id = v_me and listing_id = p_listing and status = 'to_review';
  perform private.notify(l.owner_id, 'New investor message about ' || l.name, '/inquiries/' || v_id);
  perform private.audit('inquiry.sent', v_id, jsonb_build_object('kind', p_kind));
  return v_id;
end $$;

create function public.reply_inquiry(p_inquiry uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare i record; v_me uuid := auth.uid();
begin
  select q.investor_id, x.owner_id, x.name into i from public.inquiries q
    join public.listings x on x.id = q.listing_id where q.id = p_inquiry;
  if not found or private.my_role() is null or v_me not in (i.investor_id, i.owner_id) then
    raise exception 'Conversation not found.' using errcode = '42501';
  end if;
  perform private.rate_limit('inquiry.message', 40, interval '1 day');
  insert into public.inquiry_messages (inquiry_id, sender_id, body) values (p_inquiry, v_me, trim(p_body));
  update public.inquiries set last_message_at = now() where id = p_inquiry;
  perform private.notify(case when v_me = i.owner_id then i.investor_id else i.owner_id end,
    'New message about ' || i.name, '/inquiries/' || p_inquiry);
end $$;

create function public.share_documents(p_inquiry uuid, p_shared boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_role('owner'); i record;
begin
  update public.inquiries q set documents_shared = p_shared from public.listings x
    where q.id = p_inquiry and x.id = q.listing_id and x.owner_id = v_me returning q.investor_id, x.id, x.name into i;
  if not found then raise exception 'Conversation not found.' using errcode = '42501'; end if;
  if p_shared then perform private.notify(i.investor_id, 'Documents shared for ' || i.name, '/listing/' || i.id); end if;
  perform private.audit('documents.' || case when p_shared then 'shared' else 'unshared' end, p_inquiry);
end $$;

-- Conversation list. The other side is shown by name only, never by email.
create function public.my_inquiries() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(t) order by t.last_message_at desc), '[]') from (
    select i.id, i.listing_id, l.name as listing_name, i.documents_shared, i.last_message_at,
      case when i.investor_id = (select auth.uid()) then o.company_name else p.full_name end as other_name,
      (select left(body, 140) from public.inquiry_messages m where m.inquiry_id = i.id order by id desc limit 1) as last_message
    from public.inquiries i join public.listings l on l.id = i.listing_id
    join public.owner_profiles o on o.user_id = l.owner_id join public.profiles p on p.id = i.investor_id
    where (select auth.uid()) in (i.investor_id, l.owner_id) and private.my_role() is not null) t
$$;

create function public.claim_ai_run() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.my_role() is null then raise exception 'Not allowed.' using errcode = '42501'; end if;
  perform private.rate_limit('ai.run', 20, interval '1 day');
end $$;

------------------------------------------------------------------ administrators

-- p_seen is the version the admin was looking at. If the owner edited since, the decision is refused.
create function public.admin_review_listing(p_id uuid, p_decision text, p_note text, p_seen timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.listings;
begin
  perform private.require_role('admin');
  select * into l from public.listings where id = p_id for update;
  if not found then raise exception 'Listing not found.'; end if;
  if l.updated_at <> p_seen then raise exception 'The owner changed this listing. Reload the page and review it again.'; end if;
  if p_decision = 'approved' and l.status = 'pending' then
    update public.listings set status = 'approved', review_note = '', approved_at = now(), expires_at = now() + interval '90 days' where id = p_id;
  elsif p_decision = 'rejected' and l.status = 'pending' then
    if trim(p_note) = '' then raise exception 'Tell the owner what to change.'; end if;
    update public.listings set status = 'rejected', review_note = trim(p_note) where id = p_id;
  elsif p_decision = 'removed' and l.status <> 'removed' then
    if trim(p_note) = '' then raise exception 'Give a reason for removing it.'; end if;
    update public.listings set status = 'removed', review_note = trim(p_note) where id = p_id;
  else
    raise exception 'That decision is not possible for this listing.';
  end if;
  perform private.notify(l.owner_id, l.name || case p_decision when 'approved' then ' was approved'
    when 'rejected' then ' needs changes' else ' was removed' end, '/owner/listings/' || p_id);
  perform private.audit('listing.' || p_decision, p_id, jsonb_build_object('note', p_note));
end $$;

create function public.admin_verify(p_subject text, p_id uuid, p_verified boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_role('admin'); v_owner uuid;
begin
  if p_subject = 'owner' then
    update public.owner_profiles set verified = p_verified, verified_at = case when p_verified then now() end
      where user_id = p_id and (company_name <> '' or not p_verified) returning user_id into v_owner;
    if v_owner is null then raise exception 'This owner has not entered a company name yet.'; end if;
  else
    update public.listings set revenue_verified = p_verified
      where id = p_id and (annual_revenue is not null or not p_verified) returning owner_id into v_owner;
    if v_owner is null then raise exception 'This listing has no revenue figure to verify.'; end if;
  end if;
  insert into public.verification_records (owner_id, listing_id, subject, verified, note, reviewed_by)
    values (v_owner, case when p_subject = 'revenue' then p_id end, p_subject, p_verified, coalesce(p_note, ''), v_admin);
  perform private.audit('verify.' || p_subject, p_id, jsonb_build_object('verified', p_verified, 'note', p_note));
end $$;

create function public.admin_set_distribution(p_id uuid, p_mode text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  update public.listings set distribution = p_mode where id = p_id;
  perform private.audit('listing.distribution', p_id, jsonb_build_object('mode', p_mode));
end $$;

create function public.admin_set_suspended(p_user uuid, p_suspended boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user = private.require_role('admin') then raise exception 'You can''t suspend yourself.'; end if;
  update public.profiles set suspended = p_suspended where id = p_user;
  perform private.audit('user.' || case when p_suspended then 'suspended' else 'restored' end, p_user);
end $$;

create function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  return jsonb_build_object(
    'investors', (select count(*) from public.profiles where role = 'investor'),
    'owners', (select count(*) from public.profiles where role = 'owner'),
    'pending', (select count(*) from public.listings where status = 'pending'),
    'live', (select count(*) from public.listings where status = 'approved' and distribution <> 'paused' and (expires_at is null or expires_at > now())),
    'sprints', (select count(*) from public.weekly_sessions where week_start = private.current_week()),
    'inquiries', (select count(*) from public.inquiries where created_at >= private.current_week()));
end $$;

-- Functions are callable by everyone unless told otherwise. Close them, then open the public ones to signed-in people.
revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on all functions in schema public to authenticated, service_role;
grant usage on schema private to authenticated, service_role;
-- The security rules in part 2 need these yes/no checks.
grant execute on function private.my_role(), private.is_admin(), private.owns_listing(uuid),
  private.can_view_listing(uuid), private.can_view_details(uuid), private.can_view_documents(uuid),
  private.can_edit_documents(uuid), private.in_inquiry(uuid) to authenticated, service_role;
