import type { ScenarioCategory } from '../../types/database'

export type AIInput = {
  scenarioTitle: string
  category: ScenarioCategory
  difficulty: string
  correct: boolean
  detectedFlags: string[]
  missedFlags: string[]
  previousMistakes: string[]
}

export type AIFeedback = {
  summary: string
  mistakes: string[]
  recommendations: string[]
  nextTopic: string
  provider: string
}

export interface AIProvider {
  generateFeedback(input: AIInput): Promise<AIFeedback>
}
