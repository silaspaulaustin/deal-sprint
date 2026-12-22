-- DEAL SPRINT, part 1 of 4: tables.
-- "private" holds helpers that the public API can never call directly.
create schema if not exists private;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'investor' check (role in ('investor', 'owner', 'admin')),
  full_name text not null default '' check (length(full_name) <= 120),
  email text,
  suspended boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.investor_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  bio text not null default '' check (length(bio) <= 1000),
  location text not null default '' check (length(location) <= 120)
);

-- Empty lists mean "no preference".
create table public.investor_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  opportunity_types text[] not null default '{}',
  categories text[] not null default '{}',
  regions text[] not null default '{}',
  stages text[] not null default '{}',
  risk text check (risk in ('low', 'medium', 'high')),
  budget_max numeric(14, 2) check (budget_max > 0),
  interests text not null default '' check (length(interests) <= 500),
  updated_at timestamptz not null default now()
);

create table public.owner_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  company_name text not null default '' check (length(company_name) <= 160),
  bio text not null default '' check (length(bio) <= 2000),
  website text not null default '' check (website = '' or website ~* '^https?://'),
  verified boolean not null default false,
  verified_at timestamptz
);

-- What an investor sees during the sprint.
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (length(name) between 2 and 120),
  opportunity_type text not null check (opportunity_type in ('startup', 'business', 'real_estate', 'other')),
  category text not null check (length(category) between 2 and 60),
  summary text not null default '' check (length(summary) <= 280),
  proposition text not null default '' check (length(proposition) <= 400),
  risks text not null default '' check (length(risks) <= 400),
  funding_amount numeric(14, 2) check (funding_amount > 0),
  min_investment numeric(14, 2) check (min_investment > 0),
  city text not null default '' check (length(city) <= 120),
  region text not null default '' check (length(region) <= 60),
  stage text not null default '' check (stage in ('', 'idea', 'early', 'growth', 'established')),
  risk_level text not null default 'medium' check (risk_level in ('low', 'medium', 'high')),
  annual_revenue numeric(14, 2) check (annual_revenue >= 0),
  revenue_verified boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected', 'removed')),
  distribution text not null default 'normal' check (distribution in ('normal', 'priority', 'paused')),
  review_note text not null default '',
  is_demo boolean not null default false,
  approved_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index listings_owner_idx on public.listings (owner_id);
create index listings_live_idx on public.listings (approved_at desc) where status = 'approved';

-- In-depth details. Investors see these only after shortlisting the listing.
create table public.listing_details (
  listing_id uuid primary key references public.listings (id) on delete cascade,
  description text not null default '' check (length(description) <= 8000),
  use_of_funds text not null default '' check (length(use_of_funds) <= 3000),
  growth_plan text not null default '' check (length(growth_plan) <= 3000),
  ownership text not null default '' check (length(ownership) <= 2000),
  valuation numeric(16, 2) check (valuation > 0),
  projected_revenue numeric(14, 2) check (projected_revenue >= 0)
);

-- For the review team only. Investors never see this, even after shortlisting.
create table public.listing_contacts (
  listing_id uuid primary key references public.listings (id) on delete cascade,
  contact_name text not null default '' check (length(contact_name) <= 120),
  contact_email text not null default '' check (length(contact_email) <= 200)
);

create table public.listing_documents (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  kind text not null check (kind in ('pitch_deck', 'proposal', 'financials', 'other')),
  file_name text not null check (length(file_name) between 1 and 200),
  path text not null unique,
  size_bytes integer not null check (size_bytes between 1 and 20971520),
  created_at timestamptz not null default now()
);
create index listing_documents_listing_idx on public.listing_documents (listing_id);

-- One sprint per investor per week. The unique rule makes a second one impossible.
create table public.weekly_sessions (
  id uuid primary key default gen_random_uuid(),
  investor_id uuid not null references public.profiles (id) on delete cascade,
  week_start date not null,
  started_at timestamptz not null default clock_timestamp(),
  ends_at timestamptz not null,
  submitted_at timestamptz,
  submit_reason text check (submit_reason in ('manual', 'timeout')),
  listing_count smallint not null default 0 check (listing_count between 0 and 40),
  unique (investor_id, week_start)
);
create index weekly_sessions_open_idx on public.weekly_sessions (ends_at) where submitted_at is null;

create table public.weekly_allocations (
  session_id uuid not null references public.weekly_sessions (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  position smallint not null check (position between 1 and 40),
  score smallint not null,
  reviewed_at timestamptz,
  primary key (session_id, listing_id),
  unique (session_id, position)
);
create index weekly_allocations_listing_idx on public.weekly_allocations (listing_id);

-- Three numbered slots, each usable once: the database itself cannot hold a fourth pick.
create table public.investor_selections (
  session_id uuid not null,
  listing_id uuid not null,
  slot smallint not null check (slot between 1 and 3),
  created_at timestamptz not null default now(),
  primary key (session_id, slot),
  unique (session_id, listing_id),
  foreign key (session_id, listing_id)
    references public.weekly_allocations (session_id, listing_id) on delete cascade
);
create index investor_selections_listing_idx on public.investor_selections (listing_id);

create table public.saved_opportunities (
  investor_id uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  status text not null default 'to_review' check (status in ('to_review', 'in_contact', 'due_diligence', 'passed')),
  note text not null default '' check (length(note) <= 2000),
  created_at timestamptz not null default now(),
  primary key (investor_id, listing_id)
);
create index saved_opportunities_listing_idx on public.saved_opportunities (listing_id);

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  investor_id uuid not null references public.profiles (id) on delete cascade,
  documents_shared boolean not null default false,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  unique (listing_id, investor_id)
);
create index inquiries_investor_idx on public.inquiries (investor_id);

create table public.inquiry_messages (
  id bigint generated always as identity primary key,
  inquiry_id uuid not null references public.inquiries (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null default 'message' check (kind in ('message', 'documents', 'call')),
  body text not null check (length(body) between 1 and 3000),
  created_at timestamptz not null default now()
);
create index inquiry_messages_thread_idx on public.inquiry_messages (inquiry_id, id);

create table public.verification_records (
  id bigint generated always as identity primary key,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid references public.listings (id) on delete cascade,
  subject text not null check (subject in ('owner', 'revenue')),
  verified boolean not null,
  note text not null default '',
  reviewed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index verification_records_owner_idx on public.verification_records (owner_id);

-- Ready for Stripe in a later stage. Nothing writes here yet.
create table public.subscriptions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  plan text not null default 'free',
  status text not null default 'inactive',
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  current_period_end timestamptz
);

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  link text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, id desc);

create table public.ai_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  listing_id uuid references public.listings (id) on delete cascade,
  session_id uuid references public.weekly_sessions (id) on delete cascade,
  model text not null,
  content jsonb not null,
  created_at timestamptz not null default now(),
  check ((listing_id is null) <> (session_id is null))
);
create index ai_reports_user_idx on public.ai_reports (user_id, created_at desc);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity_id uuid,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table private.rate_events (
  user_id uuid not null,
  action text not null,
  at timestamptz not null default now()
);
create index rate_events_idx on private.rate_events (user_id, action, at);
