import type { AIProvider, AIInput, AIFeedback } from './AIProvider'
import { categoryLabels } from '../../utils/scoring'

export class MockAIProvider implements AIProvider {
  async generateFeedback(input: AIInput): Promise<AIFeedback> {
    const missed = input.missedFlags.length
      ? `Не были отмечены важные признаки: ${input.missedFlags.join(', ')}.`
      : 'Все ключевые признаки угрозы были отмечены.'
    return {
      summary: input.correct
        ? `Решение в сценарии «${input.scenarioTitle}» безопасно. ${missed}`
        : `В сценарии «${input.scenarioTitle}» решение могло привести к риску. ${missed}`,
      mistakes: input.correct ? input.missedFlags : ['Выбрано небезопасное действие', ...input.missedFlags],
      recommendations: [
        'Проверяйте запрос через независимый официальный канал.',
        'Не передавайте пароли, коды подтверждения и платёжные данные собеседнику.',
      ],
      nextTopic: categoryLabels[input.category],
      provider: 'deterministic-mock',
    }
  }
}
