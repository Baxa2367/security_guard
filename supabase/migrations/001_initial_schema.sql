-- CyberGuard AI: schema, integrity rules, access control, and research summary.
-- Run this migration in the Supabase SQL Editor before supabase/seed.sql.

create extension if not exists pgcrypto;
create schema if not exists private;

-- Shared timestamp maintenance.
create or replace function public.set_updated_at()
returns trigger language plpgsql security invoker set search_path = public as $$
begin new.updated_at = now(); return new; end;
$$;

-- Core profiles. Role changes are deliberately controlled server-side only.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  role text not null default 'student' check (role in ('student', 'researcher', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public, auth as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (new.id, coalesce(new.email, ''), nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'student')
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    updated_at = now();
  return new;
end;
$$;

create or replace function public.protect_profile_identity()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if (select auth.uid()) = old.id and (old.id is distinct from new.id or old.email is distinct from new.email or old.role is distinct from new.role) then
    raise exception 'Profile identity, email, and role are managed by the system';
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_or_updated on auth.users;
create trigger on_auth_user_created_or_updated
  after insert or update of email on auth.users
  for each row execute procedure public.handle_new_user();
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles for each row execute procedure public.set_updated_at();
drop trigger if exists profiles_protect_identity on public.profiles;
create trigger profiles_protect_identity before update on public.profiles for each row execute procedure public.protect_profile_identity();

-- This narrowly scoped helper avoids recursive profile RLS. It only evaluates the caller's own role.
create or replace function private.is_current_user_staff()
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('researcher', 'admin')
  );
$$;
create or replace function private.is_current_user_admin()
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;
revoke all on function public.handle_new_user() from public;
revoke all on function public.protect_profile_identity() from public;
revoke all on function private.is_current_user_staff() from public;
revoke all on function private.is_current_user_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_current_user_staff(), private.is_current_user_admin() to authenticated;

create table if not exists public.scenarios (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('PHISHING','SOCIAL_ENGINEERING','FAKE_WEBSITE','ACCOUNT_SECURITY','SCAM','DIGITAL_HYGIENE')),
  difficulty text not null check (difficulty in ('EASY','MEDIUM','HARD')),
  context text,
  sender text,
  sender_avatar text,
  content text not null,
  correct_action text not null,
  explanation text,
  learning_objective text,
  threat_level text check (threat_level in ('LOW','MEDIUM','HIGH','CRITICAL')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.scenario_questions (
  id uuid primary key default gen_random_uuid(),
  scenario_id uuid not null references public.scenarios(id) on delete cascade,
  question text not null,
  question_type text not null check (question_type in ('SINGLE_CHOICE','MULTI_CHOICE')),
  sort_order integer not null default 0 check (sort_order >= 0)
);
create table if not exists public.scenario_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.scenario_questions(id) on delete cascade,
  answer_text text not null,
  is_correct boolean not null default false,
  sort_order integer not null default 0 check (sort_order >= 0)
);
create table if not exists public.red_flags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  category text
);
create table if not exists public.scenario_red_flags (
  scenario_id uuid not null references public.scenarios(id) on delete cascade,
  red_flag_id uuid not null references public.red_flags(id) on delete cascade,
  primary key (scenario_id, red_flag_id)
);

create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  scenario_id uuid not null references public.scenarios(id) on delete cascade,
  decision_score numeric(5,2) check (decision_score between 0 and 100),
  red_flag_score numeric(5,2) check (red_flag_score between 0 and 100),
  overall_score numeric(5,2) check (overall_score between 0 and 100),
  time_spent_seconds integer check (time_spent_seconds >= 0),
  completed boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.attempt_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  question_id uuid not null references public.scenario_questions(id) on delete cascade,
  selected_answer_id uuid references public.scenario_answers(id),
  is_correct boolean,
  created_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);
create table if not exists public.user_detected_red_flags (
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  red_flag_id uuid not null references public.red_flags(id) on delete cascade,
  primary key (attempt_id, red_flag_id)
);
create table if not exists public.ai_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  attempt_id uuid not null unique references public.attempts(id) on delete cascade,
  summary text,
  mistakes jsonb,
  recommendations jsonb,
  next_topic text,
  provider text,
  created_at timestamptz not null default now()
);

create table if not exists public.assessment_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  assessment_type text not null check (assessment_type in ('INITIAL','FINAL')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  status text not null default 'IN_PROGRESS' check (status in ('IN_PROGRESS','COMPLETED','ABANDONED')),
  check ((status = 'COMPLETED') = (completed_at is not null))
);
create table if not exists public.assessment_results (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references public.assessment_sessions(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  overall_score numeric(5,2) check (overall_score between 0 and 100),
  phishing_score numeric(5,2) check (phishing_score between 0 and 100),
  social_engineering_score numeric(5,2) check (social_engineering_score between 0 and 100),
  account_security_score numeric(5,2) check (account_security_score between 0 and 100),
  links_score numeric(5,2) check (links_score between 0 and 100),
  digital_hygiene_score numeric(5,2) check (digital_hygiene_score between 0 and 100),
  created_at timestamptz not null default now()
);
create table if not exists public.learning_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  scenarios_completed integer not null default 0 check (scenarios_completed >= 0),
  total_score numeric(5,2) check (total_score between 0 and 100)
);
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  icon text,
  requirement_type text,
  requirement_value integer check (requirement_value is null or requirement_value >= 0)
);
create table if not exists public.user_achievements (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

drop trigger if exists scenarios_set_updated_at on public.scenarios;
create trigger scenarios_set_updated_at before update on public.scenarios for each row execute procedure public.set_updated_at();

create index if not exists profiles_role_idx on public.profiles(role);
create index if not exists scenarios_category_idx on public.scenarios(category);
create index if not exists scenarios_difficulty_idx on public.scenarios(difficulty);
create index if not exists scenario_questions_scenario_idx on public.scenario_questions(scenario_id, sort_order);
create index if not exists scenario_answers_question_idx on public.scenario_answers(question_id, sort_order);
create index if not exists attempts_user_idx on public.attempts(user_id);
create index if not exists attempts_scenario_idx on public.attempts(scenario_id);
create index if not exists attempts_created_at_idx on public.attempts(created_at desc);
create index if not exists ai_feedback_user_idx on public.ai_feedback(user_id);
create index if not exists assessment_sessions_user_idx on public.assessment_sessions(user_id);
create index if not exists assessment_results_user_idx on public.assessment_results(user_id);
create index if not exists learning_sessions_user_idx on public.learning_sessions(user_id);

-- RLS is enabled on every public table exposed to the Data API.
alter table public.profiles enable row level security;
alter table public.scenarios enable row level security;
alter table public.scenario_questions enable row level security;
alter table public.scenario_answers enable row level security;
alter table public.red_flags enable row level security;
alter table public.scenario_red_flags enable row level security;
alter table public.attempts enable row level security;
alter table public.attempt_answers enable row level security;
alter table public.user_detected_red_flags enable row level security;
alter table public.ai_feedback enable row level security;
alter table public.assessment_sessions enable row level security;
alter table public.assessment_results enable row level security;
alter table public.learning_sessions enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;

create policy "Users read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "Users update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Authenticated users read scenarios" on public.scenarios for select to authenticated using (true);
create policy "Admins manage scenarios" on public.scenarios for all to authenticated using ((select private.is_current_user_admin())) with check ((select private.is_current_user_admin()));
create policy "Authenticated users read scenario questions" on public.scenario_questions for select to authenticated using (true);
create policy "Admins manage scenario questions" on public.scenario_questions for all to authenticated using ((select private.is_current_user_admin())) with check ((select private.is_current_user_admin()));
create policy "Authenticated users read scenario answers" on public.scenario_answers for select to authenticated using (true);
create policy "Admins manage scenario answers" on public.scenario_answers for all to authenticated using ((select private.is_current_user_admin())) with check ((select private.is_current_user_admin()));
create policy "Authenticated users read red flags" on public.red_flags for select to authenticated using (true);
create policy "Admins manage red flags" on public.red_flags for all to authenticated using ((select private.is_current_user_admin())) with check ((select private.is_current_user_admin()));
create policy "Authenticated users read scenario flag links" on public.scenario_red_flags for select to authenticated using (true);
create policy "Admins manage scenario flag links" on public.scenario_red_flags for all to authenticated using ((select private.is_current_user_admin())) with check ((select private.is_current_user_admin()));

create policy "Users read own attempts" on public.attempts for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create own attempts" on public.attempts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own incomplete attempts" on public.attempts for update to authenticated using ((select auth.uid()) = user_id and not completed) with check ((select auth.uid()) = user_id);
create policy "Users read own attempt answers" on public.attempt_answers for select to authenticated using (exists (select 1 from public.attempts a where a.id = attempt_id and a.user_id = (select auth.uid())));
create policy "Users create own attempt answers" on public.attempt_answers for insert to authenticated with check (exists (select 1 from public.attempts a where a.id = attempt_id and a.user_id = (select auth.uid()) and not a.completed));
create policy "Users read own detected flags" on public.user_detected_red_flags for select to authenticated using (exists (select 1 from public.attempts a where a.id = attempt_id and a.user_id = (select auth.uid())));
create policy "Users create own detected flags" on public.user_detected_red_flags for insert to authenticated with check (exists (select 1 from public.attempts a where a.id = attempt_id and a.user_id = (select auth.uid()) and not a.completed));
create policy "Users read own feedback" on public.ai_feedback for select to authenticated using ((select auth.uid()) = user_id);

create policy "Users read own assessment sessions" on public.assessment_sessions for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create own assessment sessions" on public.assessment_sessions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own assessment sessions" on public.assessment_sessions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users read own assessment results" on public.assessment_results for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create own assessment results" on public.assessment_results for insert to authenticated with check ((select auth.uid()) = user_id and exists (select 1 from public.assessment_sessions s where s.id = session_id and s.user_id = (select auth.uid())));
create policy "Users read own learning sessions" on public.learning_sessions for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create own learning sessions" on public.learning_sessions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own learning sessions" on public.learning_sessions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Authenticated users read achievements" on public.achievements for select to authenticated using (true);
create policy "Admins manage achievements" on public.achievements for all to authenticated using ((select private.is_current_user_admin())) with check ((select private.is_current_user_admin()));
create policy "Users read own achievements" on public.user_achievements for select to authenticated using ((select auth.uid()) = user_id);

-- Explicit Data API privileges; RLS remains the row-level guard.
grant usage on schema public to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.scenarios, public.scenario_questions, public.scenario_answers, public.red_flags, public.scenario_red_flags, public.achievements to authenticated;
grant select on public.scenario_questions, public.scenario_answers, public.red_flags, public.scenario_red_flags to authenticated;
grant select, insert, update on public.attempts, public.attempt_answers, public.user_detected_red_flags, public.assessment_sessions, public.assessment_results, public.learning_sessions to authenticated;
grant select on public.ai_feedback, public.user_achievements to authenticated;

-- The view itself is not granted to users. The private RPC below only returns aggregates after a staff role check.
create or replace view public.research_summary with (security_invoker = false) as
with initial_scores as (
  select user_id, overall_score, phishing_score, social_engineering_score, account_security_score, links_score, digital_hygiene_score
  from public.assessment_results r join public.assessment_sessions s on s.id = r.session_id
  where s.assessment_type = 'INITIAL' and s.status = 'COMPLETED'
), final_scores as (
  select user_id, overall_score, phishing_score, social_engineering_score, account_security_score, links_score, digital_hygiene_score
  from public.assessment_results r join public.assessment_sessions s on s.id = r.session_id
  where s.assessment_type = 'FINAL' and s.status = 'COMPLETED'
)
select count(distinct i.user_id)::bigint as participants_count,
  avg(i.overall_score) as average_initial_score, avg(f.overall_score) as average_final_score,
  avg(f.overall_score - i.overall_score) as average_improvement,
  avg(i.phishing_score) as average_phishing_before, avg(f.phishing_score) as average_phishing_after,
  avg(i.social_engineering_score) as average_social_engineering_before, avg(f.social_engineering_score) as average_social_engineering_after,
  avg(i.account_security_score) as average_account_security_before, avg(f.account_security_score) as average_account_security_after,
  avg(i.links_score) as average_links_before, avg(f.links_score) as average_links_after,
  avg(i.digital_hygiene_score) as average_digital_hygiene_before, avg(f.digital_hygiene_score) as average_digital_hygiene_after
from initial_scores i left join final_scores f on f.user_id = i.user_id;
revoke all on public.research_summary from public, anon, authenticated;
create or replace function private.get_research_summary()
returns setof public.research_summary language plpgsql stable security definer set search_path = public, private, auth as $$
begin
  if not private.is_current_user_staff() then raise exception 'Not authorized'; end if;
  return query select * from public.research_summary;
end;
$$;
revoke all on function private.get_research_summary() from public;
grant execute on function private.get_research_summary() to authenticated;
