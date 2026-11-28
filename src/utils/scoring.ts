import type { ScenarioCategory } from '../types/database'

export type CategoryScores = Record<ScenarioCategory, number>

export const categoryLabels: Record<ScenarioCategory, string> = {
  PHISHING: 'Фишинг',
  SOCIAL_ENGINEERING: 'Социальная инженерия',
  FAKE_WEBSITE: 'Подозрительные ссылки',
  ACCOUNT_SECURITY: 'Защита аккаунта',
  SCAM: 'Подозрительные ссылки',
  DIGITAL_HYGIENE: 'Цифровая гигиена',
}

export const emptyCategoryScores = (): CategoryScores => ({
  PHISHING: 0,
  SOCIAL_ENGINEERING: 0,
  FAKE_WEBSITE: 0,
  ACCOUNT_SECURITY: 0,
  SCAM: 0,
  DIGITAL_HYGIENE: 0,
})

/** The published research score: F=.30, SE=.25, A=.20, L=.15, H=.10. */
export function calculateCyberSecurityScore(scores: Partial<CategoryScores>): number {
  const phishing = scores.PHISHING ?? 0
  const socialEngineering = scores.SOCIAL_ENGINEERING ?? 0
  const accountSecurity = scores.ACCOUNT_SECURITY ?? 0
  const links = ((scores.FAKE_WEBSITE ?? 0) + (scores.SCAM ?? 0)) / (scores.FAKE_WEBSITE !== undefined && scores.SCAM !== undefined ? 2 : 1)
  const hygiene = scores.DIGITAL_HYGIENE ?? 0
  return Math.round(Math.min(100, Math.max(0, phishing * 0.3 + socialEngineering * 0.25 + accountSecurity * 0.2 + links * 0.15 + hygiene * 0.1)))
}

export function calculateImprovement(before: number | null, after: number | null): number | null {
  if (before === null || after === null) return null
  return Math.round((after - before) * 100) / 100
}

export function scoreLevel(score: number) {
  if (score < 40) return 'Начинающий'
  if (score < 60) return 'Базовый'
  if (score < 75) return 'Развивающийся'
  if (score < 90) return 'Сильный'
  return 'Продвинутый'
}

export type ScenarioEvaluation = {
  decisionScore: number
  redFlagScore: number
  overallScore: number
  detectedFlags: string[]
  missedFlags: string[]
}

export function evaluateScenario(input: {
  selectedAnswerIds: string[]
  correctAnswerIds: string[]
  selectedFlagIds: string[]
  expectedFlagIds: string[]
}): ScenarioEvaluation {
  const correct = new Set(input.correctAnswerIds)
  const selected = new Set(input.selectedAnswerIds)
  const decisionScore = correct.size === 0 ? 0 : Math.round([...correct].filter((id) => selected.has(id)).length / correct.size * 100)
  const expected = new Set(input.expectedFlagIds)
  const detectedFlags = [...expected].filter((id) => input.selectedFlagIds.includes(id))
  const missedFlags = [...expected].filter((id) => !input.selectedFlagIds.includes(id))
  const redFlagScore = expected.size === 0 ? 100 : Math.round(detectedFlags.length / expected.size * 100)
  return { decisionScore, redFlagScore, overallScore: Math.round(decisionScore * 0.6 + redFlagScore * 0.4), detectedFlags, missedFlags }
}
