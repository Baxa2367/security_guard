import { ArrowLeft, KeyRound, Mail, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { useLocale } from '../i18n/LocaleContext'
import { LocaleSwitch } from '../components/LocaleSwitch'

type Props = { mode: 'request' | 'reset' }

export function PasswordRecoveryPage({ mode }: Props) {
  const { tr } = useLocale()
  const { requestPasswordReset, isConfigured, loading: authLoading, session } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const isReset = mode === 'reset'

  const submitRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setMessage('')
    const normalizedEmail = email.trim()
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setError(tr('Введите корректный адрес электронной почты.', 'Дұрыс электрондық пошта мекенжайын енгізіңіз.'))
      return
    }
    setSubmitting(true)
    try {
      const redirectTo = new URL('/reset-password', window.location.origin).toString()
      const result = await requestPasswordReset(normalizedEmail, redirectTo)
      if (result.error) setError(result.error)
      else setMessage(tr('Если аккаунт с таким адресом существует, мы отправили на него ссылку для смены пароля. Проверьте также папку «Спам».', 'Егер осы мекенжайға тіркелгі болса, құпиясөзді өзгерту сілтемесін жібердік. «Спам» бумасын да тексеріңіз.'))
    } catch {
      setError(tr('Не удалось отправить письмо. Проверьте подключение и попробуйте ещё раз.', 'Хатты жіберу мүмкін болмады. Байланысты тексеріп, қайталап көріңіз.'))
    } finally {
      setSubmitting(false)
    }
  }

  const submitNewPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setMessage('')
    if (password.length < 8) {
      setError(tr('Новый пароль должен содержать не менее 8 символов.', 'Жаңа құпиясөз кемінде 8 таңбадан тұруы керек.'))
      return
    }
    if (password !== confirmation) {
      setError(tr('Пароли не совпадают.', 'Құпиясөздер сәйкес келмейді.'))
      return
    }
    if (!supabase || !session) {
      setError(tr('Ссылка для восстановления недействительна или истекла. Запросите новую.', 'Қалпына келтіру сілтемесі жарамсыз немесе мерзімі өткен. Жаңасын сұратыңыз.'))
      return
    }
    setSubmitting(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) setError(updateError.message)
      else {
        setMessage(tr('Пароль успешно изменён. Открываем ваш кабинет…', 'Құпиясөз өзгертілді. Жеке кабинетіңіз ашылады…'))
        window.setTimeout(() => navigate('/dashboard', { replace: true }), 800)
      }
    } catch {
      setError(tr('Не удалось изменить пароль. Запросите новую ссылку и повторите попытку.', 'Құпиясөзді өзгерту мүмкін болмады. Жаңа сілтеме сұратып, қайталап көріңіз.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (isReset && authLoading) {
    return <main className="auth-page"><div className="auth-locale"><LocaleSwitch /></div><section className="auth-card glass-panel auth-recovery-state"><span className="loading-orb" /><p>{tr('Проверяем ссылку восстановления…', 'Қалпына келтіру сілтемесі тексерілуде…')}</p></section></main>
  }

  const hasRecoverySession = Boolean(session)

  return (
    <main className="auth-page">
      <Link className="brand" to="/"><ShieldCheck size={21} />CYBERGUARD AI</Link>
      <div className="auth-locale"><LocaleSwitch /></div>
      <section className="auth-card glass-panel">
        <div className="recovery-icon">{isReset ? <KeyRound size={23} /> : <Mail size={23} />}</div>
        <p className="eyebrow">{tr('ВОССТАНОВЛЕНИЕ ДОСТУПА', 'ҚОЛЖЕТІМДІЛІКТІ ҚАЛПЫНА КЕЛТІРУ')}</p>
        <h1>{isReset ? tr('Создайте новый пароль', 'Жаңа құпиясөз жасаңыз') : tr('Забыли пароль?', 'Құпиясөзді ұмыттыңыз ба?')}</h1>
        <p>{isReset ? tr('Выберите новый пароль длиной не менее 8 символов.', 'Кемінде 8 таңбадан тұратын жаңа құпиясөз таңдаңыз.') : tr('Укажите почту аккаунта — мы отправим ссылку, чтобы безопасно задать новый пароль.', 'Тіркелгі email мекенжайын енгізіңіз — жаңа құпиясөз орнату сілтемесін жібереміз.')}</p>

        {!isConfigured ? <p className="form-note form-error" role="alert">{tr('Supabase не настроен. Проверьте параметры подключения в .env.', 'Supabase бапталмаған. .env файлындағы қосылу параметрлерін тексеріңіз.')}</p> : isReset && !hasRecoverySession ? (
          <div className="recovery-expired"><p>{tr('Для этой страницы нет действующей ссылки восстановления. Запросите новую ссылку и откройте её из письма.', 'Бұл бетте жарамды қалпына келтіру сілтемесі жоқ. Жаңа сілтеме сұратып, оны хаттан ашыңыз.')}</p><Link className="button" to="/forgot-password">{tr('Запросить ссылку', 'Сілтеме сұрату')}</Link></div>
        ) : message && !isReset ? (
          <div className="recovery-success" role="status"><Mail size={20} /><p>{message}</p><Link className="text-link" to="/login">{tr('Вернуться ко входу', 'Кіру бетіне оралу')}</Link></div>
        ) : (
          <form onSubmit={isReset ? submitNewPassword : submitRequest} noValidate>
            {!isReset ? <label>{tr('Электронная почта', 'Электрондық пошта')}<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" disabled={submitting} required /></label> : <>
              <label>{tr('Новый пароль', 'Жаңа құпиясөз')}<input type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={tr('Не менее 8 символов', 'Кемінде 8 таңба')} disabled={submitting} required /></label>
              <label>{tr('Повторите пароль', 'Құпиясөзді қайталаңыз')}<input type="password" autoComplete="new-password" minLength={8} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder={tr('Введите пароль ещё раз', 'Құпиясөзді қайта енгізіңіз')} disabled={submitting} required /></label>
            </>}
            {error && <p className="form-note form-error" role="alert">{error}</p>}
            {isReset && message && <p className="form-note form-success" role="status">{message}</p>}
            <button className="button" type="submit" disabled={submitting}>{submitting ? tr('Подождите…', 'Күте тұрыңыз…') : isReset ? tr('Сохранить новый пароль', 'Жаңа құпиясөзді сақтау') : tr('Отправить ссылку', 'Сілтемені жіберу')}</button>
          </form>
        )}

        <Link className="recovery-back" to="/login"><ArrowLeft size={15} />{tr('Ко входу', 'Кіру бетіне')}</Link>
      </section>
    </main>
  )
}
