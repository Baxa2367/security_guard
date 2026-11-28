type AuthLikeError = { message?: string; status?: number } | null

export function getAuthErrorMessage(error: AuthLikeError): string {
  const message = error?.message?.toLowerCase() ?? ''
  if (message.includes('invalid login credentials')) return 'Неверный email или пароль.'
  if (message.includes('email not confirmed')) return 'Подтвердите email, прежде чем войти.'
  if (message.includes('already registered') || message.includes('already been registered')) return 'Этот email уже зарегистрирован. Попробуйте войти.'
  if (message.includes('password should be at least')) return 'Пароль должен содержать не менее 8 символов.'
  if (message.includes('rate limit') || error?.status === 429) return 'Слишком много попыток. Подождите немного и повторите.'
  if (message.includes('secret api key') || message.includes('forbidden use of secret')) return 'В браузер добавлен секретный ключ Supabase. Отзовите его и используйте только publishable/anon key.'
  if (message.includes('invalid api key') || message.includes('apikey')) return 'Ключ Supabase недействителен. Проверьте VITE_SUPABASE_ANON_KEY и перезапустите сервер разработки.'
  if (message.includes('network') || message.includes('fetch')) return 'Не удалось подключиться к сервису. Проверьте интернет-соединение.'
  return 'Не удалось выполнить действие. Повторите попытку позже.'
}
