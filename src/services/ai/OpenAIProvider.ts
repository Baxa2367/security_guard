import type { AIProvider, AIInput, AIFeedback } from './AIProvider'

/**
 * Browser clients never call OpenAI directly. This adapter calls the protected
 * Supabase Edge Function, which owns OPENAI_API_KEY and may fall back safely.
 */
export class OpenAIProvider implements AIProvider {
  private readonly invoke: (input: AIInput) => Promise<AIFeedback>

  constructor(invoke: (input: AIInput) => Promise<AIFeedback>) {
    this.invoke = invoke
  }
  generateFeedback(input: AIInput) { return this.invoke(input) }
}
