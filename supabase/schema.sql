-- Run this SQL in your Supabase project's SQL Editor to create the subjects table.

create table if not exists public.subjects (
  id text primary key,
  name text not null check (char_length(name) > 0 and char_length(name) <= 80),
  code text not null check (char_length(code) > 0 and char_length(code) <= 24),
  attended integer not null default 0 check (attended >= 0),
  total integer not null default 0 check (total >= 0 and attended <= total),
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

-- Enable Row Level Security so public browser clients cannot query directly.
-- The Express server connects securely using SUPABASE_SERVICE_ROLE_KEY.
alter table public.subjects enable row level security;
