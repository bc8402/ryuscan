-- RyuScan database. Paste into Supabase → SQL Editor → New query → Run.
-- Row level security is on with no policies: the browser can't read or write
-- these tables directly. Every read and write goes through the app's API
-- routes, which check who is signed in first.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  name text,
  payout text,
  created_at timestamptz not null default now()
);

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references auth.users (id) on delete cascade,
  grader text not null default 'PSA',
  cert text not null,
  grade text,
  grade_label text,
  card_name text,
  year text,
  brand text,
  card_number text,
  variety text,
  created_at timestamptz not null default now(),
  withdrawn boolean not null default false,
  -- offer (buyer)
  offer_cents integer,
  offer_note text,
  offer_at timestamptz,
  passed boolean not null default false,
  -- answer (seller)
  response text check (response in ('accepted', 'declined')),
  response_offer_at timestamptz,
  response_at timestamptz,
  ship_carrier text,
  ship_tracking text,
  shipped_at timestamptz,
  -- receiving and payout (buyer)
  received_at timestamptz,
  paid_at timestamptz,
  paid_note text,
  -- private to the buyer, never sent to sellers
  comp_cents integer,
  comp_note text
);
create index if not exists submissions_seller_idx on public.submissions (seller_id, created_at desc);
create index if not exists submissions_created_idx on public.submissions (created_at desc);

create table if not exists public.settings (
  id integer primary key default 1 check (id = 1),
  shop_name text,
  buying_note text,
  ship_note text
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.psa_cache (
  cert text primary key,
  data jsonb not null,
  fetched_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.submissions enable row level security;
alter table public.settings enable row level security;
alter table public.psa_cache enable row level security;
