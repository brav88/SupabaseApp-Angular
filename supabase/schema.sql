-- =============================================================================
-- Supabase Schema for the Angular TaskFlow App
-- Run this in your Supabase SQL Editor (Database → SQL Editor → New query).
-- =============================================================================

-- ─── Extensions ──────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- =============================================================================
-- 1. PROFILES TABLE
--    One row per authenticated user, automatically created on sign-up.
-- =============================================================================
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Auto-insert a profile row when a new user registers.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data ->> 'full_name'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ─── Row Level Security ───────────────────────────────────────────────────────
alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);


-- =============================================================================
-- 2. TASKS TABLE
-- =============================================================================
create type public.task_status   as enum ('todo', 'in_progress', 'done');
create type public.task_priority as enum ('low', 'medium', 'high');

create table if not exists public.tasks (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 120),
  description text,
  status      public.task_status   not null default 'todo',
  priority    public.task_priority not null default 'medium',
  due_date    timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Keep updated_at current automatically.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger tasks_updated_at
  before update on public.tasks
  for each row execute procedure public.set_updated_at();

-- ─── Indexes ──────────────────────────────────────────────────────────────────
create index if not exists tasks_user_id_idx    on public.tasks (user_id);
create index if not exists tasks_status_idx     on public.tasks (status);
create index if not exists tasks_due_date_idx   on public.tasks (due_date);

-- ─── Row Level Security ───────────────────────────────────────────────────────
alter table public.tasks enable row level security;

create policy "Users can manage their own tasks"
  on public.tasks
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ─── Realtime ─────────────────────────────────────────────────────────────────
-- Enable Postgres changes publication for the tasks table so the Angular
-- real-time subscription receives INSERT / UPDATE / DELETE events.
alter publication supabase_realtime add table public.tasks;
