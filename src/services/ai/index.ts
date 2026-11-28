import { MockAIProvider } from './MockAIProvider'
import { OpenAIProvider } from './OpenAIProvider'
import { supabase } from '../../lib/supabase'
import type { AIFeedback, AIInput } from './AIProvider'

const fallbackProvider = new MockAIProvider()

async function requestEdgeFeedback(input: AIInput): Promise<AIFeedback> {
  if (!supabase) return fallbackProvider.generateFeedback(input)
  try {
    const { data, error } = await supabase.functions.invoke('ai-feedback', { body: input })
    if (error) throw error
    if (data && typeof data.summary === 'string') {
      return {
        summary: data.summary,
        mistakes: Array.isArray(data.mistakes) ? data.mistakes : [],
        recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
        nextTopic: typeof data.nextTopic === 'string' ? data.nextTopic : input.category,
        provider: typeof data.provider === 'string' ? data.provider : 'edge-fallback',
      }
    }
  } catch {
    // Feedback must never block a saved learning attempt.
  }
  return fallbackProvider.generateFeedback(input)
}

export const aiProvider = supabase
  ? new OpenAIProvider(requestEdgeFeedback)
  : fallbackProvider
export type { AIProvider, AIFeedback, AIInput } from './AIProvider'
