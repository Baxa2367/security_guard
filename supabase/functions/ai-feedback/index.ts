// Supabase Edge Function. Deploy with: supabase functions deploy ai-feedback
// Set OPENAI_API_KEY with: supabase secrets set OPENAI_API_KEY=...
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'

type FeedbackRequest = { scenarioTitle?: string; missedFlags?: string[]; correct?: boolean }

serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const input = await request.json() as FeedbackRequest
  const fallback = {
    summary: input.correct ? 'Решение безопасно; продолжайте проверять источник сообщения.' : 'Это решение могло создать риск; используйте независимый официальный канал.',
    mistakes: input.missedFlags ?? [],
    recommendations: ['Не сообщайте коды подтверждения и пароли.', 'Проверяйте обращение через официальный сайт или номер.'],
    nextTopic: 'Практические сценарии',
    provider: 'edge-fallback',
  }
  const key = Deno.env.get('OPENAI_API_KEY')
  if (!key) return Response.json(fallback)
  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'gpt-4.1-mini', input: `Give concise Russian defensive cyber-safety feedback for the safe educational scenario "${input.scenarioTitle ?? 'scenario'}". Do not provide attack instructions. Return one paragraph only.` }),
    })
    if (!response.ok) return Response.json(fallback)
    const result = await response.json() as { output_text?: string }
    return Response.json({ ...fallback, summary: result.output_text?.trim() || fallback.summary, provider: 'openai-edge' })
  } catch {
    return Response.json(fallback)
  }
})
