-- Supabase initial schema for Smart Proctor Guardian
-- Run this in Supabase SQL Editor for your project

-- Note: Supabase has built-in auth.users
-- We'll store role and profile in public.profiles, linked to auth.users

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null check (role in ('student','proctor','admin')),
  institution_id uuid null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.exam_sessions (
  id uuid primary key,
  student_id uuid not null references public.profiles(id) on delete restrict,
  student_name text not null,
  exam_name text not null,
  status text not null check (status in ('waiting','active','paused','completed','terminated')),
  started_at timestamptz not null,
  ended_at timestamptz null,
  camera_status text not null check (camera_status in ('granted','denied','requesting')),
  violations_count int not null default 0,
  duration_minutes int not null default 0,
  risk_score numeric not null default 0,
  created_at timestamptz default now()
);

create index if not exists idx_exam_sessions_student_id on public.exam_sessions(student_id);
create index if not exists idx_exam_sessions_status on public.exam_sessions(status);

create table if not exists public.violations (
  id uuid primary key,
  session_id uuid not null references public.exam_sessions(id) on delete cascade,
  type text not null check (type in ('no_face','multiple_faces','behavior','tab_switch','camera_blocked','audio','security')),
  description text not null,
  severity text not null check (severity in ('low','medium','high')),
  timestamp timestamptz not null default now(),
  screenshot_url text null
);

create index if not exists idx_violations_session_id on public.violations(session_id);
create index if not exists idx_violations_timestamp on public.violations(timestamp);

create table if not exists public.snapshots (
  id uuid primary key,
  session_id uuid not null references public.exam_sessions(id) on delete cascade,
  timestamp timestamptz not null default now(),
  image_data text null, -- base64 or data URL (for demo). Prefer object storage in prod and store URL
  storage_url text null
);

create index if not exists idx_snapshots_session_id on public.snapshots(session_id);

create table if not exists public.activities (
  id uuid primary key,
  session_id uuid not null references public.exam_sessions(id) on delete cascade,
  type text not null check (type in ('login','exam_start','violation','camera_change','exam_end','system_check')),
  description text not null,
  timestamp timestamptz not null default now(),
  metadata jsonb
);

create index if not exists idx_activities_session_id on public.activities(session_id);
create index if not exists idx_activities_timestamp on public.activities(timestamp);

create table if not exists public.risk_metrics (
  id uuid primary key,
  session_id uuid not null references public.exam_sessions(id) on delete cascade,
  timestamp timestamptz not null default now(),
  face_presence numeric null,
  multi_face numeric null,
  gaze_away numeric null,
  tab_switch numeric null,
  behavior_score numeric null,
  audio_noise numeric null,
  overall_score numeric not null
);

create index if not exists idx_risk_metrics_session_id on public.risk_metrics(session_id);

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.exam_sessions enable row level security;
alter table public.violations enable row level security;
alter table public.snapshots enable row level security;
alter table public.activities enable row level security;
alter table public.risk_metrics enable row level security;

-- Simple policies for demo: owners can read/write their own, proctors/admins can read all
-- In production, refine these policies.

-- Profiles
create policy if not exists "profiles_self_read" on public.profiles for select using ( auth.uid() = id );
create policy if not exists "profiles_self_update" on public.profiles for update using ( auth.uid() = id );

-- Exam sessions
create policy if not exists "sessions_student_access" on public.exam_sessions for select using (
  student_id = auth.uid()
);
create policy if not exists "sessions_student_insert" on public.exam_sessions for insert with check (
  student_id = auth.uid()
);

-- Proctors can read all (attach proctor role via JWT or use auth.jwt() claims)
-- Example: grant read to role 'proctor' via a claim `role` in JWT

-- Violations
create policy if not exists "violations_student_access" on public.violations for select using (
  session_id in (select id from public.exam_sessions where student_id = auth.uid())
);
create policy if not exists "violations_student_insert" on public.violations for insert with check (
  session_id in (select id from public.exam_sessions where student_id = auth.uid())
);

-- Snapshots
create policy if not exists "snapshots_student_access" on public.snapshots for select using (
  session_id in (select id from public.exam_sessions where student_id = auth.uid())
);
create policy if not exists "snapshots_student_insert" on public.snapshots for insert with check (
  session_id in (select id from public.exam_sessions where student_id = auth.uid())
);

-- Activities
create policy if not exists "activities_student_access" on public.activities for select using (
  session_id in (select id from public.exam_sessions where student_id = auth.uid())
);
create policy if not exists "activities_student_insert" on public.activities for insert with check (
  session_id in (select id from public.exam_sessions where student_id = auth.uid())
);

-- Risk metrics
create policy if not exists "risk_student_access" on public.risk_metrics for select using (
  session_id in (select id from public.exam_sessions where student_id = auth.uid())
);
create policy if not exists "risk_student_insert" on public.risk_metrics for insert with check (
  session_id in (select id from public.exam_sessions where student_id = auth.uid())
);
