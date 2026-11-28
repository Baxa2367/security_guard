import { supabase } from '../../lib/supabase'
import type { ScenarioCategory } from '../../types/database'
import { emptyCategoryScores, type CategoryScores } from '../../utils/scoring'

export type ProgressSnapshot = {
  overall: number | null
  scores: CategoryScores
  completed: number
  averageScenario: number | null
  history: Array<{ date: string; score: number }>
  weakest: ScenarioCategory | null
  achievements: Array<{ id: string; title: string; description: string; unlocked: boolean; progress: number; target: number }>
  comparison: {
    initial: number | null
    final: number | null
    improvement: number | null
    categories: Array<{ label: string; initial: number | null; final: number | null; improvement: number | null }>
  }
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function getLearningStreak(timestamps: string[]) {
  const activeDays = new Set(timestamps.map((timestamp) => dateKey(new Date(timestamp))))
  const cursor = new Date()
  cursor.setHours(0, 0, 0, 0)
  if (!activeDays.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1)
  let streak = 0
  while (activeDays.has(dateKey(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

export async function getProgress(userId: string): Promise<ProgressSnapshot> {
  if (!supabase) throw new Error('Supabase не настроен.')
  const [{ data: attempts, error: attemptsError }, { data: results, error: resultsError }, { data: scenarios, error: scenariosError }, { data: sessions, error: sessionsError }] = await Promise.all([
    supabase.from('attempts').select('scenario_id, decision_score, red_flag_score, overall_score, created_at').eq('user_id', userId).eq('completed', true).order('created_at'),
    supabase.from('assessment_results').select('session_id, overall_score, phishing_score, social_engineering_score, account_security_score, links_score, digital_hygiene_score, created_at').eq('user_id', userId).order('created_at'),
    // The catalog view exposes the category without granting access to answer keys.
    supabase.from('scenario_catalog').select('id, category'),
    supabase.from('assessment_sessions').select('id, assessment_type').eq('user_id', userId).eq('status', 'COMPLETED'),
  ])
  if (attemptsError || resultsError || scenariosError || sessionsError) throw attemptsError ?? resultsError ?? scenariosError ?? sessionsError
  const categories = new Map((scenarios ?? []).map((scenario) => [scenario.id, scenario.category]))
  const grouped = new Map<ScenarioCategory, number[]>()
  for (const attempt of attempts ?? []) {
    const category = categories.get(attempt.scenario_id)
    if (category && attempt.overall_score !== null) grouped.set(category, [...(grouped.get(category) ?? []), Number(attempt.overall_score)])
  }
  const scores = emptyCategoryScores()
  const latest = results?.at(-1)
  const assessmentTypes = new Map((sessions ?? []).map((session) => [session.id, session.assessment_type]))
  const initialResult = (results ?? []).find((result) => assessmentTypes.get(result.session_id) === 'INITIAL') ?? null
  const finalResult = (results ?? []).filter((result) => assessmentTypes.get(result.session_id) === 'FINAL').at(-1) ?? null
  const diagnosticScore = latest?.overall_score === null || latest?.overall_score === undefined ? null : Number(latest.overall_score)
  const toScore = (value: number | null) => value === null ? null : Number(value)
  const initialScore = toScore(initialResult?.overall_score ?? null)
  const finalScore = toScore(finalResult?.overall_score ?? null)
  const categoryComparison = [
    { label: 'Фишинг', initial: toScore(initialResult?.phishing_score ?? null), final: toScore(finalResult?.phishing_score ?? null) },
    { label: 'Социальная инженерия', initial: toScore(initialResult?.social_engineering_score ?? null), final: toScore(finalResult?.social_engineering_score ?? null) },
    { label: 'Защита аккаунта', initial: toScore(initialResult?.account_security_score ?? null), final: toScore(finalResult?.account_security_score ?? null) },
    { label: 'Подозрительные ссылки', initial: toScore(initialResult?.links_score ?? null), final: toScore(finalResult?.links_score ?? null) },
    { label: 'Цифровая гигиена', initial: toScore(initialResult?.digital_hygiene_score ?? null), final: toScore(finalResult?.digital_hygiene_score ?? null) },
  ].map((category) => ({ ...category, improvement: category.initial === null || category.final === null ? null : category.final - category.initial }))
  const comparison = { initial: initialScore, final: finalScore, improvement: initialScore === null || finalScore === null ? null : finalScore - initialScore, categories: categoryComparison }
  if (latest) {
    scores.PHISHING = Number(latest.phishing_score ?? 0)
    scores.SOCIAL_ENGINEERING = Number(latest.social_engineering_score ?? 0)
    scores.ACCOUNT_SECURITY = Number(latest.account_security_score ?? 0)
    scores.FAKE_WEBSITE = Number(latest.links_score ?? 0)
    scores.SCAM = 0
    scores.DIGITAL_HYGIENE = Number(latest.digital_hygiene_score ?? 0)
  } else {
    for (const [category, values] of grouped) scores[category] = Math.round(values.reduce((total, score) => total + score, 0) / values.length)
  }
  const values = Object.entries(scores).filter(([, value]) => value > 0) as Array<[ScenarioCategory, number]>
  const overall = diagnosticScore
  const averageScenario = attempts?.length ? Math.round((attempts.reduce((sum, item) => sum + Number(item.overall_score ?? 0), 0) / attempts.length) * 10) / 10 : null
  const weakest = values.length ? values.reduce((smallest, item) => item[1] < smallest[1] ? item : smallest)[0] : null
  const completed = attempts?.length ?? 0
  const completedAttempts = attempts ?? []
  const phishingCorrect = completedAttempts.filter((attempt) => categories.get(attempt.scenario_id) === 'PHISHING' && Number(attempt.decision_score) === 100).length
  const socialEngineeringCorrect = completedAttempts.filter((attempt) => categories.get(attempt.scenario_id) === 'SOCIAL_ENGINEERING' && Number(attempt.decision_score) === 100).length
  const perfectScenarios = completedAttempts.filter((attempt) => Number(attempt.decision_score) === 100 && Number(attempt.red_flag_score) === 100).length
  const learningStreak = getLearningStreak(completedAttempts.map((attempt) => attempt.created_at))
  const achievements = [
    { id: 'first-defense', title: 'Первая защита', description: 'Завершите первый учебный сценарий.', progress: Math.min(completed, 1), target: 1 },
    { id: 'steady-practice', title: 'Уверенная практика', description: 'Завершите пять учебных сценариев.', progress: Math.min(completed, 5), target: 5 },
    { id: 'phishing-hunter', title: 'Охотник на фишинг', description: 'Верно решите 10 сценариев о фишинге.', progress: Math.min(phishingCorrect, 10), target: 10 },
    { id: 'social-engineering-detector', title: 'Детектор манипуляций', description: 'Верно решите 10 сценариев о социальной инженерии.', progress: Math.min(socialEngineeringCorrect, 10), target: 10 },
    { id: 'perfect-scenario', title: 'Безошибочный разбор', description: 'Распознайте угрозу и все её признаки в одном сценарии.', progress: Math.min(perfectScenarios, 1), target: 1 },
    { id: 'cyber-guardian', title: 'Киберстраж', description: 'Получите не менее 90 баллов в диагностике.', progress: Math.min(diagnosticScore ?? 0, 90), target: 90 },
    { id: 'learning-streak', title: 'Учебный ритм', description: 'Занимайтесь три дня подряд.', progress: Math.min(learningStreak, 3), target: 3 },
  ].map((achievement) => ({ ...achievement, unlocked: achievement.progress >= achievement.target }))
  return { overall, scores, completed, averageScenario, weakest, achievements, comparison, history: (attempts ?? []).filter((attempt) => attempt.overall_score !== null).map((attempt) => ({ date: new Date(attempt.created_at).toLocaleDateString('ru-RU'), score: Number(attempt.overall_score) })) }
}
