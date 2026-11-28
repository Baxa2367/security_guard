import { supabase } from '../../lib/supabase'
import type { Database } from '../../types/database'

export type ScenarioRow = Database['public']['Views']['scenario_catalog']['Row']
export type ScenarioCatalogItem = ScenarioRow & {
  attemptCount: number
  bestScore: number | null
  lastScore: number | null
  lastAttemptAt: string | null
}
export type AnswerRow = Database['public']['Views']['scenario_answers_public']['Row']
export type QuestionRow = Database['public']['Tables']['scenario_questions']['Row']
export type FlagRow = Database['public']['Tables']['red_flags']['Row']

export type ScenarioDetail = ScenarioRow & {
  questions: Array<QuestionRow & { answers: AnswerRow[] }>
  flags: FlagRow[]
}

export async function getScenarios(userId: string): Promise<ScenarioCatalogItem[]> {
  if (!supabase) throw new Error('Supabase не настроен. Добавьте параметры подключения в .env.')
  const [{ data: scenarios, error: scenariosError }, { data: attempts, error: attemptsError }] = await Promise.all([
    supabase.from('scenario_catalog').select('*').order('created_at'),
    supabase.from('attempts').select('scenario_id, overall_score, created_at').eq('user_id', userId).eq('completed', true).order('created_at', { ascending: false }),
  ])
  if (scenariosError || attemptsError) throw scenariosError ?? attemptsError

  const stats = new Map<string, { attemptCount: number; bestScore: number | null; lastScore: number | null; lastAttemptAt: string | null }>()
  for (const attempt of attempts ?? []) {
    const previous = stats.get(attempt.scenario_id)
    const score = attempt.overall_score === null ? null : Number(attempt.overall_score)
    stats.set(attempt.scenario_id, {
      attemptCount: (previous?.attemptCount ?? 0) + 1,
      bestScore: score === null ? previous?.bestScore ?? null : Math.max(previous?.bestScore ?? 0, score),
      // Results are ordered newest first, so the first record is the latest attempt.
      lastScore: previous ? previous.lastScore : score,
      lastAttemptAt: previous ? previous.lastAttemptAt : attempt.created_at,
    })
  }

  return (scenarios ?? []).map((scenario) => ({
    ...scenario,
    ...(stats.get(scenario.id) ?? { attemptCount: 0, bestScore: null, lastScore: null, lastAttemptAt: null }),
  }))
}

export async function getScenario(id: string): Promise<ScenarioDetail> {
  if (!supabase) throw new Error('Supabase не настроен. Добавьте параметры подключения в .env.')
  const { data: scenario, error } = await supabase.from('scenario_catalog').select('*').eq('id', id).single()
  if (error) throw error
  const { data: questions, error: questionsError } = await supabase.from('scenario_questions').select('*').eq('scenario_id', id).order('sort_order')
  if (questionsError) throw questionsError
  const questionIds = questions.map((question) => question.id)
  const { data: answers, error: answersError } = questionIds.length
    ? await supabase.from('scenario_answers_public').select('*').in('question_id', questionIds).order('sort_order')
    : { data: [], error: null }
  if (answersError) throw answersError
  const { data: links, error: flagsError } = await supabase.from('scenario_red_flags').select('red_flag_id').eq('scenario_id', id)
  if (flagsError) throw flagsError
  const flagIds = links.map((link) => link.red_flag_id)
  const { data: flags, error: flagError } = flagIds.length
    ? await supabase.from('red_flags').select('*').in('id', flagIds)
    : { data: [], error: null }
  if (flagError) throw flagError
  return {
    ...scenario,
    questions: questions.map((question) => ({ ...question, answers: answers.filter((answer) => answer.question_id === question.id) })),
    flags,
  }
}
