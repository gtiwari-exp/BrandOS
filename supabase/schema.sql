-- ============================================================
-- BrandOS Database Schema — Sprint 1 & 2
-- Run this in your Supabase SQL editor (Database → SQL Editor → New query)
-- ============================================================

-- Enable UUID extension (already enabled in Supabase by default)
create extension if not exists "uuid-ossp";

-- ── Profiles ──────────────────────────────────────────────────────────────────
-- Extended user profile linked to Supabase auth.users
create table public.profiles (
  id            uuid references auth.users on delete cascade primary key,
  email         text not null,
  full_name     text,
  avatar_url    text,
  created_at    timestamptz default now() not null,
  updated_at    timestamptz default now() not null
);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Brand workspaces ──────────────────────────────────────────────────────────
create table public.brands (
  id            uuid default uuid_generate_v4() primary key,
  owner_id      uuid references public.profiles(id) on delete cascade not null,
  name          text not null,
  industry      text,
  logo_url      text,
  created_at    timestamptz default now() not null,
  updated_at    timestamptz default now() not null
);

-- ── Brand memory ──────────────────────────────────────────────────────────────
create table public.brand_memory (
  id            uuid default uuid_generate_v4() primary key,
  brand_id      uuid references public.brands(id) on delete cascade not null,
  -- Core memory fields
  tone_of_voice text,                      -- Tone of voice description
  positioning   text,                      -- Brand positioning statement
  do_not_say    text[] default '{}',       -- Array of guardrail phrases
  -- Structured fields
  audiences     jsonb default '[]',        -- Array of audience profile objects
  learnings     jsonb default '[]',        -- Array of AI learning objects
  custom_items  jsonb default '[]',        -- Free-form memory items
  -- Meta
  updated_at    timestamptz default now() not null
);

-- Ensure one memory record per brand
create unique index brand_memory_brand_id_idx on public.brand_memory(brand_id);

-- ── Audience profiles (stored in brand_memory.audiences but also queryable) ──
-- audiences JSONB structure:
-- {
--   id: string,
--   name: string,
--   description: string,
--   channels: string[],        -- e.g. ["Instagram", "YouTube"]
--   age_range: string,         -- e.g. "25-34"
--   avg_order_value: string,   -- e.g. "₹3,200"
--   notes: string,
--   created_at: string
-- }

-- ── Campaigns ─────────────────────────────────────────────────────────────────
create table public.campaigns (
  id              uuid default uuid_generate_v4() primary key,
  brand_id        uuid references public.brands(id) on delete cascade not null,
  name            text not null default 'Untitled Campaign',
  status          text not null default 'draft'
                  check (status in ('draft','strategy','content','scheduled','live','complete')),
  -- Brief fields
  brief_text      text,
  objective       text,
  budget          text,
  duration        text,
  channels        text[] default '{}',
  -- AI outputs (stored as text to preserve exact generations)
  strategy_text   text,
  strategy_approved_at timestamptz,
  -- Meta
  launched_at     timestamptz,
  created_at      timestamptz default now() not null,
  updated_at      timestamptz default now() not null
);

-- ── Content items ─────────────────────────────────────────────────────────────
create table public.content_items (
  id            uuid default uuid_generate_v4() primary key,
  campaign_id   uuid references public.campaigns(id) on delete cascade not null,
  channel       text not null,             -- e.g. "Instagram"
  format        text not null,             -- e.g. "Reel caption"
  copy_text     text not null,             -- The generated copy
  copy_hindi    text,                      -- Hindi variant (nullable)
  tags          text[] default '{}',
  status        text not null default 'pending'
                check (status in ('pending','approved','rejected')),
  guardrail_violations text[] default '{}', -- Any do-not-say phrases found
  sort_order    int default 0,
  created_at    timestamptz default now() not null,
  updated_at    timestamptz default now() not null
);

-- ── AI feedback log ───────────────────────────────────────────────────────────
create table public.ai_feedback (
  id            uuid default uuid_generate_v4() primary key,
  brand_id      uuid references public.brands(id) on delete set null,
  campaign_id   uuid references public.campaigns(id) on delete set null,
  content_item_id uuid references public.content_items(id) on delete set null,
  module        text not null,             -- 'M1','M2','M3','M5'
  prompt_hash   text,                      -- SHA256 of prompt (for dedup/analysis)
  rating        smallint check (rating in (-1, 1)), -- -1 = thumbs down, 1 = thumbs up
  feedback_text text,                      -- Optional comment
  session_id    text,                      -- Browser session identifier
  created_at    timestamptz default now() not null
);

-- ── Performance metrics ───────────────────────────────────────────────────────
create table public.campaign_metrics (
  id              uuid default uuid_generate_v4() primary key,
  campaign_id     uuid references public.campaigns(id) on delete cascade not null,
  channel         text not null,
  -- Core metrics
  spend           numeric(12,2),
  revenue         numeric(12,2),
  roas            numeric(8,2),
  ctr             numeric(6,3),
  cpa             numeric(10,2),
  impressions     bigint,
  clicks          bigint,
  conversions     int,
  budget_pct_used numeric(5,1),
  -- AI analysis
  anomalies       jsonb default '[]',
  reallocation    jsonb,
  -- Meta
  reported_at     timestamptz default now() not null,
  created_at      timestamptz default now() not null
);

-- ── Row Level Security ────────────────────────────────────────────────────────
alter table public.profiles         enable row level security;
alter table public.brands           enable row level security;
alter table public.brand_memory     enable row level security;
alter table public.campaigns        enable row level security;
alter table public.content_items    enable row level security;
alter table public.ai_feedback      enable row level security;
alter table public.campaign_metrics enable row level security;

-- Profiles: users can only read/update their own profile
create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);

-- Brands: owners have full access
create policy "Brand owners full access"
  on public.brands for all using (owner_id = auth.uid());

-- Brand memory: via brand ownership
create policy "Brand memory via ownership"
  on public.brand_memory for all
  using (brand_id in (select id from public.brands where owner_id = auth.uid()));

-- Campaigns: via brand ownership
create policy "Campaigns via brand ownership"
  on public.campaigns for all
  using (brand_id in (select id from public.brands where owner_id = auth.uid()));

-- Content items: via campaign → brand ownership
create policy "Content items via brand ownership"
  on public.content_items for all
  using (campaign_id in (
    select c.id from public.campaigns c
    join public.brands b on c.brand_id = b.id
    where b.owner_id = auth.uid()
  ));

-- AI feedback: users can insert and read their own brand's feedback
create policy "AI feedback via brand ownership"
  on public.ai_feedback for all
  using (brand_id in (select id from public.brands where owner_id = auth.uid()));

-- Campaign metrics: via brand ownership
create policy "Metrics via brand ownership"
  on public.campaign_metrics for all
  using (campaign_id in (
    select c.id from public.campaigns c
    join public.brands b on c.brand_id = b.id
    where b.owner_id = auth.uid()
  ));

-- ── Indexes ───────────────────────────────────────────────────────────────────
create index campaigns_brand_id_idx       on public.campaigns(brand_id);
create index campaigns_status_idx         on public.campaigns(status);
create index content_items_campaign_idx   on public.content_items(campaign_id);
create index content_items_status_idx     on public.content_items(status);
create index ai_feedback_brand_idx        on public.ai_feedback(brand_id);
create index ai_feedback_module_idx       on public.ai_feedback(module);
create index campaign_metrics_campaign_idx on public.campaign_metrics(campaign_id);

-- ── Updated_at triggers ───────────────────────────────────────────────────────
create or replace function public.update_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger update_brands_updated_at
  before update on public.brands
  for each row execute function public.update_updated_at();

create trigger update_brand_memory_updated_at
  before update on public.brand_memory
  for each row execute function public.update_updated_at();

create trigger update_campaigns_updated_at
  before update on public.campaigns
  for each row execute function public.update_updated_at();

create trigger update_content_items_updated_at
  before update on public.content_items
  for each row execute function public.update_updated_at();
