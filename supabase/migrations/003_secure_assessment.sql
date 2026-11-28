-- Server-owned diagnostic sessions and scoring.
-- Run after 001_initial_schema.sql and 002_security_and_research.sql.

create table if not exists private.assessment_session_questions (
  session_id uuid not null references public.assessment_sessions(id) on delete cascade,
  question_id uuid not null references public.scenario_questions(id) on delete cascade,
  primary key (session_id, question_id)
);
alter table private.assessment_session_questions enable row level security;
revoke all on private.assessment_session_questions from public, anon, authenticated;

create or replace function public.start_assessment()
returns jsonb
language plpgsql
security definer
set search_path = public, private, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_session_id uuid;
  v_assessment_type text;
  v_question_count integer;
  v_questions jsonb;
  v_question_ids uuid[];
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;

  if exists (
    select 1 from public.assessment_sessions
    where user_id = v_user_id and assessment_type = 'INITIAL' and status = 'COMPLETED'
  ) then v_assessment_type := 'FINAL';
  else v_assessment_type := 'INITIAL'; end if;

  -- Abandoned browser sessions cannot block a new attempt.
  update public.assessment_sessions
  set status = 'ABANDONED'
  where user_id = v_user_id and status = 'IN_PROGRESS';

  with candidates as (
    select q.id as question_id,
      case
        when s.category = 'PHISHING' then 'PHISHING'
        when s.category = 'SOCIAL_ENGINEERING' then 'SOCIAL_ENGINEERING'
        when s.category = 'ACCOUNT_SECURITY' then 'ACCOUNT_SECURITY'
        when s.category in ('FAKE_WEBSITE', 'SCAM') then 'LINKS'
        when s.category = 'DIGITAL_HYGIENE' then 'DIGITAL_HYGIENE'
      end as score_category,
      row_number() over (partition by case
        when s.category = 'PHISHING' then 'PHISHING'
        when s.category = 'SOCIAL_ENGINEERING' then 'SOCIAL_ENGINEERING'
        when s.category = 'ACCOUNT_SECURITY' then 'ACCOUNT_SECURITY'
        when s.category in ('FAKE_WEBSITE', 'SCAM') then 'LINKS'
        when s.category = 'DIGITAL_HYGIENE' then 'DIGITAL_HYGIENE'
      end order by random()) as category_order
    from public.scenario_questions q
    join public.scenarios s on s.id = q.scenario_id
    where exists (select 1 from public.scenario_answers a where a.question_id = q.id)
  )
  select array_agg(question_id), count(*) into v_question_ids, v_question_count
  from candidates where category_order <= 4;
  if v_question_count <> 20 then
    raise exception 'Диагностике нужны минимум 4 вопроса в каждой из 5 категорий (сейчас доступно %).', v_question_count;
  end if;

  insert into public.assessment_sessions(user_id, assessment_type, status)
  values (v_user_id, v_assessment_type, 'IN_PROGRESS') returning id into v_session_id;

  insert into private.assessment_session_questions(session_id, question_id)
  select v_session_id, question_id from unnest(v_question_ids) as chosen(question_id);

  select jsonb_agg(jsonb_build_object(
    'id', q.id,
    'scenario_id', q.scenario_id,
    'question', q.question,
    'question_type', q.question_type,
    'sort_order', q.sort_order,
    'scenario', jsonb_build_object(
      'id', s.id, 'title', s.title, 'category', s.category,
      'context', s.context, 'sender', s.sender,
      'sender_avatar', s.sender_avatar, 'content', s.content,
      'threat_level', s.threat_level, 'learning_objective', s.learning_objective
    ),
    'answers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'question_id', a.question_id,
        'answer_text', a.answer_text, 'sort_order', a.sort_order
      ) order by a.sort_order)
      from public.scenario_answers a where a.question_id = q.id
    ), '[]'::jsonb)
  ) order by random()) into v_questions
  from unnest(v_question_ids) as selected(question_id)
  join public.scenario_questions q on q.id = selected.question_id
  join public.scenarios s on s.id = q.scenario_id;

  return jsonb_build_object('session_id', v_session_id, 'assessment_type', v_assessment_type, 'questions', v_questions);
end;
$$;

create or replace function public.submit_assessment(p_session_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, private, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_total integer;
  v_submitted integer;
  v_valid integer;
  v_phishing numeric;
  v_social numeric;
  v_account numeric;
  v_links numeric;
  v_hygiene numeric;
  v_overall numeric;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_answers) <> 'array' then raise exception 'Answers must be an array'; end if;
  if not exists (
    select 1 from public.assessment_sessions
    where id = p_session_id and user_id = v_user_id and status = 'IN_PROGRESS'
  ) then raise exception 'Assessment session is unavailable'; end if;

  select count(*) into v_total from private.assessment_session_questions where session_id = p_session_id;
  select count(distinct (item->>'question_id')) into v_submitted from jsonb_array_elements(p_answers) item;
  if v_total <> 20 or v_submitted <> v_total or jsonb_array_length(p_answers) <> v_total then
    raise exception 'Answer all 20 diagnostic questions exactly once';
  end if;

  with submitted as (
    select x.question_id, x.answer_id
    from jsonb_to_recordset(p_answers) as x(question_id uuid, answer_id uuid)
  )
  select count(*) into v_valid
  from submitted a
  join private.assessment_session_questions sq on sq.question_id = a.question_id and sq.session_id = p_session_id
  join public.scenario_answers answer on answer.id = a.answer_id and answer.question_id = a.question_id;
  if v_valid <> v_total then raise exception 'Answers do not match this assessment'; end if;

  with submitted as (
    select x.question_id, x.answer_id
    from jsonb_to_recordset(p_answers) as x(question_id uuid, answer_id uuid)
  ), marks as (
    select case
        when s.category = 'PHISHING' then 'PHISHING'
        when s.category = 'SOCIAL_ENGINEERING' then 'SOCIAL_ENGINEERING'
        when s.category = 'ACCOUNT_SECURITY' then 'ACCOUNT_SECURITY'
        when s.category in ('FAKE_WEBSITE', 'SCAM') then 'LINKS'
        when s.category = 'DIGITAL_HYGIENE' then 'DIGITAL_HYGIENE'
      end as score_category,
      answer.is_correct
    from submitted a
    join private.assessment_session_questions sq on sq.question_id = a.question_id and sq.session_id = p_session_id
    join public.scenario_questions q on q.id = a.question_id
    join public.scenarios s on s.id = q.scenario_id
    join public.scenario_answers answer on answer.id = a.answer_id and answer.question_id = q.id
  )
  select
    round(100.0 * count(*) filter (where score_category = 'PHISHING' and is_correct) / nullif(count(*) filter (where score_category = 'PHISHING'), 0)),
    round(100.0 * count(*) filter (where score_category = 'SOCIAL_ENGINEERING' and is_correct) / nullif(count(*) filter (where score_category = 'SOCIAL_ENGINEERING'), 0)),
    round(100.0 * count(*) filter (where score_category = 'ACCOUNT_SECURITY' and is_correct) / nullif(count(*) filter (where score_category = 'ACCOUNT_SECURITY'), 0)),
    round(100.0 * count(*) filter (where score_category = 'LINKS' and is_correct) / nullif(count(*) filter (where score_category = 'LINKS'), 0)),
    round(100.0 * count(*) filter (where score_category = 'DIGITAL_HYGIENE' and is_correct) / nullif(count(*) filter (where score_category = 'DIGITAL_HYGIENE'), 0))
  into v_phishing, v_social, v_account, v_links, v_hygiene from marks;

  v_overall := round(v_phishing * .30 + v_social * .25 + v_account * .20 + v_links * .15 + v_hygiene * .10);

  insert into public.assessment_results(
    session_id, user_id, overall_score, phishing_score,
    social_engineering_score, account_security_score, links_score, digital_hygiene_score
  ) values (
    p_session_id, v_user_id, v_overall, v_phishing,
    v_social, v_account, v_links, v_hygiene
  );
  update public.assessment_sessions
  set status = 'COMPLETED', completed_at = now()
  where id = p_session_id and user_id = v_user_id;

  return jsonb_build_object(
    'session_id', p_session_id, 'overall_score', v_overall,
    'phishing_score', v_phishing, 'social_engineering_score', v_social,
    'account_security_score', v_account, 'links_score', v_links,
    'digital_hygiene_score', v_hygiene
  );
end;
$$;

revoke all on function public.start_assessment() from public, anon;
revoke all on function public.submit_assessment(uuid, jsonb) from public, anon;
grant execute on function public.start_assessment() to authenticated;
grant execute on function public.submit_assessment(uuid, jsonb) to authenticated;

-- Clients may read their results but can no longer forge scores or complete sessions directly.
revoke insert on public.assessment_results from authenticated;
revoke insert, update on public.assessment_sessions from authenticated;

-- Keep answer keys out of browser-readable scenario rows. Trusted feedback is
-- returned only after the learner submits an answer to submit_scenario_attempt.
create or replace view public.scenario_catalog with (security_invoker = true) as
select id, title, category, difficulty, context, sender, sender_avatar, content,
  learning_objective, threat_level, created_at, updated_at
from public.scenarios;
create or replace view public.scenario_answers_public with (security_invoker = true) as
select id, question_id, answer_text, sort_order from public.scenario_answers;
revoke select on public.scenarios from authenticated;
grant select (id, title, category, difficulty, context, sender, sender_avatar, content,
  learning_objective, threat_level, created_at, updated_at) on public.scenarios to authenticated;
revoke select on public.scenario_answers from authenticated;
grant select (id, question_id, answer_text, sort_order) on public.scenario_answers to authenticated;
grant select on public.scenario_catalog, public.scenario_answers_public to authenticated;

create or replace function public.submit_scenario_attempt(
  p_scenario_id uuid, p_question_id uuid, p_answer_id uuid, p_flag_ids uuid[] default '{}'
) returns jsonb
language plpgsql security definer
set search_path = public, private, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_correct boolean;
  v_expected uuid[];
  v_detected uuid[];
  v_decision numeric;
  v_flags numeric;
  v_overall numeric;
  v_attempt_id uuid;
  v_result jsonb;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.scenario_questions where id = p_question_id and scenario_id = p_scenario_id) then
    raise exception 'Question does not belong to this scenario';
  end if;
  select is_correct into v_correct from public.scenario_answers
  where id = p_answer_id and question_id = p_question_id;
  if not found then raise exception 'Answer does not belong to this question'; end if;

  select coalesce(array_agg(red_flag_id), '{}') into v_expected
  from public.scenario_red_flags where scenario_id = p_scenario_id;
  if coalesce(cardinality(p_flag_ids), 0) > 0 and exists (
    select 1 from unnest(p_flag_ids) chosen(flag_id)
    where not (chosen.flag_id = any(v_expected))
  ) then raise exception 'Selected risk indicators do not belong to this scenario'; end if;
  select coalesce(array_agg(distinct flag_id), '{}') into v_detected
  from unnest(coalesce(p_flag_ids, '{}')) picked(flag_id);

  v_decision := case when v_correct then 100 else 0 end;
  v_flags := case when cardinality(v_expected) = 0 then 100
    else round(100.0 * (select count(*) from unnest(v_expected) expected(id) where expected.id = any(v_detected)) / cardinality(v_expected)) end;
  v_overall := round(v_decision * .6 + v_flags * .4);

  insert into public.attempts(user_id, scenario_id, decision_score, red_flag_score, overall_score, completed)
  values (v_user_id, p_scenario_id, v_decision, v_flags, v_overall, false) returning id into v_attempt_id;
  insert into public.attempt_answers(attempt_id, question_id, selected_answer_id, is_correct)
  values (v_attempt_id, p_question_id, p_answer_id, v_correct);
  insert into public.user_detected_red_flags(attempt_id, red_flag_id)
  select v_attempt_id, flag_id from unnest(v_detected) selected(flag_id);
  update public.attempts set completed = true where id = v_attempt_id;

  select jsonb_build_object(
    'attempt_id', v_attempt_id,
    'decision_score', v_decision,
    'red_flag_score', v_flags,
    'overall_score', v_overall,
    'detected_flags', to_jsonb(v_detected),
    'missed_flags', to_jsonb(array(select id from unnest(v_expected) missing(id) where not id = any(v_detected))),
    'explanation', s.explanation,
    'correct_action', s.correct_action
  ) into v_result
  from public.scenarios s where s.id = p_scenario_id;
  return v_result;
end;
$$;

revoke all on function public.submit_scenario_attempt(uuid, uuid, uuid, uuid[]) from public, anon;
grant execute on function public.submit_scenario_attempt(uuid, uuid, uuid, uuid[]) to authenticated;
revoke insert, update on public.attempts, public.attempt_answers, public.user_detected_red_flags from authenticated;

create or replace function public.admin_get_scenario(p_scenario_id uuid)
returns jsonb language plpgsql security definer
set search_path = public, private, auth as $$
declare v_result jsonb;
begin
  if not private.is_current_user_admin() then raise exception 'Not authorized'; end if;
  select to_jsonb(s) || jsonb_build_object('question', q.question)
    into v_result
  from public.scenarios s
  left join lateral (select question from public.scenario_questions where scenario_id = s.id order by sort_order limit 1) q on true
  where s.id = p_scenario_id;
  if v_result is null then raise exception 'Scenario not found'; end if;
  return v_result;
end;
$$;

create or replace function public.admin_save_scenario(p_scenario_id uuid, p_payload jsonb)
returns uuid language plpgsql security definer
set search_path = public, private, auth as $$
declare
  v_id uuid := p_scenario_id;
  v_question_id uuid;
  v_answer_id uuid;
  v_correct_action text := nullif(trim(p_payload->>'correct_action'), '');
begin
  if not private.is_current_user_admin() then raise exception 'Not authorized'; end if;
  if nullif(trim(p_payload->>'title'), '') is null or nullif(trim(p_payload->>'content'), '') is null or v_correct_action is null then
    raise exception 'Название, симуляция и безопасный ответ обязательны';
  end if;
  if v_id is null then
    insert into public.scenarios(title, category, difficulty, context, sender, content, correct_action, explanation, learning_objective, threat_level)
    values (
      trim(p_payload->>'title'), p_payload->>'category', p_payload->>'difficulty',
      nullif(trim(p_payload->>'context'), ''), nullif(trim(p_payload->>'sender'), ''),
      trim(p_payload->>'content'), v_correct_action, nullif(trim(p_payload->>'explanation'), ''),
      nullif(trim(p_payload->>'learning_objective'), ''), coalesce(nullif(p_payload->>'threat_level', ''), 'MEDIUM')
    ) returning id into v_id;
    insert into public.scenario_questions(scenario_id, question, question_type)
    values (v_id, coalesce(nullif(trim(p_payload->>'question'), ''), 'Какое действие будет наиболее безопасным?'), 'SINGLE_CHOICE')
    returning id into v_question_id;
    insert into public.scenario_answers(question_id, answer_text, is_correct, sort_order) values
      (v_question_id, v_correct_action, true, 0),
      (v_question_id, 'Действовать сразу по инструкции из сообщения.', false, 1),
      (v_question_id, 'Передать запрошенные данные, чтобы не терять время.', false, 2);
  else
    update public.scenarios set title = trim(p_payload->>'title'), category = p_payload->>'category',
      difficulty = p_payload->>'difficulty', context = nullif(trim(p_payload->>'context'), ''),
      sender = nullif(trim(p_payload->>'sender'), ''), content = trim(p_payload->>'content'),
      correct_action = v_correct_action, explanation = nullif(trim(p_payload->>'explanation'), ''),
      learning_objective = nullif(trim(p_payload->>'learning_objective'), ''),
      threat_level = coalesce(nullif(p_payload->>'threat_level', ''), 'MEDIUM')
    where id = v_id;
    if not found then raise exception 'Scenario not found'; end if;
    select id into v_question_id from public.scenario_questions where scenario_id = v_id order by sort_order limit 1;
    if v_question_id is not null then
      update public.scenario_questions set question = coalesce(nullif(trim(p_payload->>'question'), ''), 'Какое действие будет наиболее безопасным?') where id = v_question_id;
      select id into v_answer_id from public.scenario_answers where question_id = v_question_id and is_correct limit 1;
      if v_answer_id is not null then update public.scenario_answers set answer_text = v_correct_action where id = v_answer_id; end if;
    else
      insert into public.scenario_questions(scenario_id, question, question_type)
      values (v_id, coalesce(nullif(trim(p_payload->>'question'), ''), 'Какое действие будет наиболее безопасным?'), 'SINGLE_CHOICE')
      returning id into v_question_id;
      insert into public.scenario_answers(question_id, answer_text, is_correct, sort_order) values
        (v_question_id, v_correct_action, true, 0),
        (v_question_id, 'Действовать сразу по инструкции из сообщения.', false, 1),
        (v_question_id, 'Передать запрошенные данные, чтобы не терять время.', false, 2);
    end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.admin_delete_scenario(p_scenario_id uuid)
returns void language plpgsql security definer
set search_path = public, private, auth as $$
begin
  if not private.is_current_user_admin() then raise exception 'Not authorized'; end if;
  delete from public.scenarios where id = p_scenario_id;
  if not found then raise exception 'Scenario not found'; end if;
end;
$$;

revoke all on function public.admin_get_scenario(uuid), public.admin_save_scenario(uuid, jsonb), public.admin_delete_scenario(uuid) from public, anon;
grant execute on function public.admin_get_scenario(uuid), public.admin_save_scenario(uuid, jsonb), public.admin_delete_scenario(uuid) to authenticated;

-- Make pre/post aggregates consistent: use the first INITIAL and the latest FINAL per user.
create or replace view public.research_summary with (security_invoker = false) as
with initial_scores as (
  select distinct on (r.user_id) r.user_id, r.overall_score, r.phishing_score,
    r.social_engineering_score, r.account_security_score, r.links_score, r.digital_hygiene_score
  from public.assessment_results r join public.assessment_sessions s on s.id = r.session_id
  where s.assessment_type = 'INITIAL' and s.status = 'COMPLETED'
  order by r.user_id, r.created_at asc
), final_scores as (
  select distinct on (r.user_id) r.user_id, r.overall_score, r.phishing_score,
    r.social_engineering_score, r.account_security_score, r.links_score, r.digital_hygiene_score
  from public.assessment_results r join public.assessment_sessions s on s.id = r.session_id
  where s.assessment_type = 'FINAL' and s.status = 'COMPLETED'
  order by r.user_id, r.created_at desc
)
select count(i.user_id)::bigint as participants_count,
  avg(i.overall_score) as average_initial_score, avg(f.overall_score) as average_final_score,
  avg(f.overall_score - i.overall_score) as average_improvement,
  avg(i.phishing_score) as average_phishing_before, avg(f.phishing_score) as average_phishing_after,
  avg(i.social_engineering_score) as average_social_engineering_before, avg(f.social_engineering_score) as average_social_engineering_after,
  avg(i.account_security_score) as average_account_security_before, avg(f.account_security_score) as average_account_security_after,
  avg(i.links_score) as average_links_before, avg(f.links_score) as average_links_after,
  avg(i.digital_hygiene_score) as average_digital_hygiene_before, avg(f.digital_hygiene_score) as average_digital_hygiene_after
from initial_scores i left join final_scores f on f.user_id = i.user_id;
revoke all on public.research_summary from public, anon, authenticated;

-- Stable user identifiers are not needed for analysis; exports use a per-export row number instead.
drop function if exists public.get_research_export();
create or replace function public.get_research_export()
returns table (
  participant_code text, initial_score numeric, final_score numeric, improvement numeric,
  phishing_before numeric, phishing_after numeric, social_engineering_before numeric, social_engineering_after numeric,
  account_security_before numeric, account_security_after numeric, links_before numeric, links_after numeric,
  digital_hygiene_before numeric, digital_hygiene_after numeric
) language sql volatile security definer set search_path = public, private, auth as $$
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
  ), paired as (
    select i.user_id, i.overall_score as initial_score, f.overall_score as final_score,
      f.overall_score - i.overall_score as improvement,
      i.phishing_score as phishing_before, f.phishing_score as phishing_after,
      i.social_engineering_score as social_engineering_before, f.social_engineering_score as social_engineering_after,
      i.account_security_score as account_security_before, f.account_security_score as account_security_after,
      i.links_score as links_before, f.links_score as links_after,
      i.digital_hygiene_score as digital_hygiene_before, f.digital_hygiene_score as digital_hygiene_after
    from initial_scores i left join final_scores f on f.user_id = i.user_id
    where private.is_current_user_staff()
  )
  select row_number() over (order by random())::text, initial_score, final_score, improvement,
    phishing_before, phishing_after, social_engineering_before, social_engineering_after,
    account_security_before, account_security_after, links_before, links_after,
    digital_hygiene_before, digital_hygiene_after
  from paired;
$$;
revoke all on function public.get_research_export() from public, anon;
grant execute on function public.get_research_export() to authenticated;
