-- Completes the client-side training flow without weakening RLS.
-- Attempt details are written while the attempt is open, then frozen.

create policy "Users create own feedback" on public.ai_feedback
for insert to authenticated with check ((select auth.uid()) = user_id and exists (
  select 1 from public.attempts where id = attempt_id and user_id = (select auth.uid())
));
grant insert on public.ai_feedback to authenticated;

-- A public-schema RPC is required for PostgREST. It returns aggregate rows only
-- and performs the role check in the security-definer function.
create or replace function public.get_research_summary()
returns setof public.research_summary language plpgsql stable security definer
set search_path = public, private, auth as $$
begin
  if not private.is_current_user_staff() then raise exception 'Not authorized'; end if;
  return query select * from public.research_summary;
end;
$$;
revoke all on function public.get_research_summary() from public, anon;
grant execute on function public.get_research_summary() to authenticated;

create or replace function public.get_research_export()
returns table (
  participant_id uuid, initial_score numeric, final_score numeric, improvement numeric,
  phishing_before numeric, phishing_after numeric, social_engineering_before numeric, social_engineering_after numeric,
  account_security_before numeric, account_security_after numeric, links_before numeric, links_after numeric,
  digital_hygiene_before numeric, digital_hygiene_after numeric
) language sql stable security definer set search_path = public, private, auth as $$
  with initial_scores as (
    select distinct on (r.user_id) r.* from public.assessment_results r
    join public.assessment_sessions s on s.id = r.session_id
    where s.assessment_type = 'INITIAL' and s.status = 'COMPLETED'
    order by r.user_id, r.created_at asc
  ), final_scores as (
    select distinct on (r.user_id) r.* from public.assessment_results r
    join public.assessment_sessions s on s.id = r.session_id
    where s.assessment_type = 'FINAL' and s.status = 'COMPLETED'
    order by r.user_id, r.created_at desc
  )
  select i.user_id, i.overall_score, f.overall_score, f.overall_score - i.overall_score,
    i.phishing_score, f.phishing_score, i.social_engineering_score, f.social_engineering_score,
    i.account_security_score, f.account_security_score, i.links_score, f.links_score,
    i.digital_hygiene_score, f.digital_hygiene_score
  from initial_scores i left join final_scores f on f.user_id = i.user_id
  where private.is_current_user_staff();
$$;
revoke all on function public.get_research_export() from public, anon;
grant execute on function public.get_research_export() to authenticated;
