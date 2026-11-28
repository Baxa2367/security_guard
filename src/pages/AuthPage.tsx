import { ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useLocale } from '../i18n/LocaleContext'
import { LocaleSwitch } from '../components/LocaleSwitch'

type Props = { mode: 'login' | 'register' }
type FormValues = { fullName: string; email: string; password: string; confirmPassword: string }
const initialValues: FormValues = { fullName: '', email: '', password: '', confirmPassword: '' }

export function AuthPage({ mode }: Props) {
  const { tr } = useLocale()
  const [values, setValues] = useState<FormValues>(initialValues)
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { signIn, signUp, isConfigured } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const isRegister = mode === 'register'
  const destination = (location.state as { from?: string } | null)?.from ?? '/dashboard'
  const update = (field: keyof FormValues) => (event: React.ChangeEvent<HTMLInputElement>) => setValues((current) => ({ ...current, [field]: event.target.value }))

  const validate = (): string | null => {
    if (isRegister && !values.fullName.trim()) return tr('Укажите полное имя.', 'Толық атыңызды енгізіңіз.')
    if (!/^\S+@\S+\.\S+$/.test(values.email)) return tr('Введите корректный email.', 'Дұрыс email енгізіңіз.')
    if (values.password.length < 8) return tr('Пароль должен содержать не менее 8 символов.', 'Құпиясөз кемінде 8 таңбадан тұруы керек.')
    if (isRegister && values.password !== values.confirmPassword) return tr('Пароли не совпадают.', 'Құпиясөздер сәйкес келмейді.')
    return null
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const validationError = validate()
    if (validationError) { setMessage(validationError); return }
    setMessage('')
    setSubmitting(true)
    const result = isRegister
      ? await signUp({ fullName: values.fullName.trim(), email: values.email.trim(), password: values.password })
      : await signIn({ email: values.email.trim(), password: values.password })
    setSubmitting(false)
    if (result.error) { setMessage(result.error); return }
    if (result.requiresEmailConfirmation) { setMessage(tr('Проверьте email для подтверждения аккаунта.', 'Тіркелгіні растау үшін email поштаңызды тексеріңіз.')); return }
    navigate(destination, { replace: true })
  }

  return <main className="auth-page"><Link className="brand" to="/"><ShieldCheck size={21} />CYBERGUARD AI</Link><div className="auth-locale"><LocaleSwitch /></div><section className="auth-card glass-panel"><p className="eyebrow">{tr('ЗАЩИЩЁННЫЙ ДОСТУП', 'ҚОРҒАЛҒАН ҚОЛЖЕТІМДІЛІК')}</p><h1>{isRegister ? tr('Создайте аккаунт', 'Тіркелгі жасаңыз') : tr('С возвращением', 'Қайта қош келдіңіз')}</h1><p>{isRegister ? tr('Сохраняйте результаты и развивайте навыки в своём темпе.', 'Нәтижелерді сақтап, дағдыларыңызды өз қарқыныңызбен дамытыңыз.') : tr('Войдите, чтобы продолжить обучение.', 'Оқуды жалғастыру үшін кіріңіз.')}</p>{!isConfigured ? <p className="form-note form-error" role="alert">{tr('Supabase не настроен. Проверьте параметры подключения в .env.', 'Supabase бапталмаған. .env файлындағы қосылу параметрлерін тексеріңіз.')}</p> : <form onSubmit={submit} noValidate>{isRegister && <label>{tr('Полное имя', 'Толық аты')}<input value={values.fullName} onChange={update('fullName')} autoComplete="name" placeholder={tr('Ваше имя', 'Атыңыз')} disabled={submitting} /></label>}<label>{tr('Электронная почта', 'Электрондық пошта')}<input value={values.email} onChange={update('email')} type="email" autoComplete="email" placeholder="name@example.com" disabled={submitting} /></label><label>{tr('Пароль', 'Құпиясөз')}<input value={values.password} onChange={update('password')} minLength={8} type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} placeholder={tr('Не менее 8 символов', 'Кемінде 8 таңба')} disabled={submitting} /></label>{isRegister && <label>{tr('Подтвердите пароль', 'Құпиясөзді растаңыз')}<input value={values.confirmPassword} onChange={update('confirmPassword')} minLength={8} type="password" autoComplete="new-password" placeholder={tr('Повторите пароль', 'Құпиясөзді қайталаңыз')} disabled={submitting} /></label>}<button className="button" type="submit" disabled={submitting}>{submitting ? (isRegister ? tr('Создаём аккаунт…', 'Тіркелгі жасалуда…') : tr('Входим…', 'Кіруде…')) : (isRegister ? tr('Создать аккаунт', 'Тіркелгі жасау') : tr('Войти', 'Кіру'))}</button></form>}{!isRegister && isConfigured && <Link className="forgot-password-link" to="/forgot-password">{tr('Забыли пароль?', 'Құпиясөзді ұмыттыңыз ба?')}</Link>}{message && <p className={`form-note ${message.includes('Подтвердите') ? '' : 'form-error'}`} role="status">{message}</p>}<p className="auth-switch">{isRegister ? tr('Уже есть аккаунт?', 'Тіркелгіңіз бар ма?') : tr('Впервые здесь?', 'Алғаш рет келдіңіз бе?')} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? tr('Войти', 'Кіру') : tr('Зарегистрироваться', 'Тіркелу')}</Link></p></section></main>
}
