import {
  Database,
  FileSpreadsheet,
  LockKeyhole,
  LogOut,
  Mail,
  Save,
  Settings2,
  UserRound,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import type { ResearchSummary } from '../types/database'
import { AdminPanel } from '../features/admin/AdminPanel'

type Kind = 'profile' | 'research' | 'admin'

const config: Record<
  Kind,
  {
    eyebrow: string
    title: string
    description: string
    icon: typeof UserRound
  }
> = {
  profile: {
    eyebrow: 'ЛИЧНОЕ ПРОСТРАНСТВО',
    title: 'Ваш профиль',
    description:
      'Управляйте своими данными и просматривайте состояние обучения.',
    icon: UserRound,
  },
  research: {
    eyebrow: 'ИССЛЕДОВАТЕЛЬСКИЙ РЕЖИМ',
    title: 'Исследование',
    description:
      'Агрегированные результаты исследования доступны пользователям с ролью исследователя.',
    icon: FileSpreadsheet,
  },
  admin: {
    eyebrow: 'АДМИНИСТРИРОВАНИЕ',
    title: 'Управление платформой',
    description:
      'Раздел для модерации сценариев и контроля образовательной программы.',
    icon: Settings2,
  },
}

export function WorkspacePage({ kind }: { kind: Kind }) {
  const item = config[kind]
  const Icon = item.icon

  const {
    user,
    profile,
    loading,
    profileLoading,
    updateProfile,
    signOut,
  } = useAuth()

  const [fullName, setFullName] = useState(profile?.full_name ?? '')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [research, setResearch] = useState<ResearchSummary | null>(null)
  const [researchError, setResearchError] = useState('')

  useEffect(() => {
  setFullName(profile?.full_name ?? '')
}, [profile])

  useEffect(() => {
    if (kind !== 'research' || !supabase) return
    supabase.rpc('get_research_summary').then(({ data, error: rpcError }) => {
      if (rpcError) setResearchError(rpcError.message)
      else setResearch(data?.[0] ?? null)
    })
  }, [kind])

  const exportResearch = async () => {
    if (!supabase) return
    setResearchError('')
    const { data, error: exportError } = await supabase.rpc('get_research_export')
    if (exportError) { setResearchError(exportError.message); return }
    const rows = data ?? []
    const headers = ['participant_code', 'initial_score', 'final_score', 'improvement', 'phishing_before', 'phishing_after', 'social_engineering_before', 'social_engineering_after', 'account_security_before', 'account_security_after', 'links_before', 'links_after', 'digital_hygiene_before', 'digital_hygiene_after']
    const csv = [headers.join(','), ...rows.map((row) => headers.map((header) => String(row[header as keyof typeof row] ?? '')).join(','))].join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    link.download = 'cyberguard-research-export.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  if (loading) {
    return (
      <div className="page">
        <PageHeader
          eyebrow={item.eyebrow}
          title={item.title}
          description={item.description}
        />

        <section className="content-card workspace-notice">
          <p>Восстанавливаем сессию...</p>
        </section>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="page">
        <PageHeader
          eyebrow={item.eyebrow}
          title={item.title}
          description={item.description}
        />

        <section className="content-card workspace-notice">
          <Icon size={36} />
          <h2>Необходима авторизация</h2>
          <p>
            Войдите в аккаунт, чтобы открыть этот раздел и сохранить свой
            прогресс.
          </p>

          <a href="/login" className="primary-button">
            Войти в аккаунт
          </a>
        </section>
      </div>
    )
  }

  if (kind === 'profile') {
    const displayedName =
      profile?.full_name || user.user_metadata?.full_name || 'Пользователь'

    const role = profile?.role ?? 'student'

    const handleSave = async () => {
      setSaving(true)
      setMessage('')
      setError('')

      const result = await updateProfile({
        full_name: fullName,
      })

      setSaving(false)

      if (result.error) {
        setError(result.error)
        return
      }

      setMessage('Профиль успешно сохранён.')
    }

    const handleSignOut = async () => {
      await signOut()
    }

    return (
      <div className="page">
        <PageHeader
          eyebrow={item.eyebrow}
          title={item.title}
          description={item.description}
        />

        <section className="content-card profile-card">
          <div className="profile-header">
            <div className="profile-avatar">
              {displayedName.charAt(0).toUpperCase()}
            </div>

            <div>
              <h2>{displayedName}</h2>
              <span className="profile-role">{role}</span>
            </div>
          </div>

          {profileLoading ? (
            <p>Загружаем данные профиля...</p>
          ) : (
            <div className="profile-form">
              <label>
                <span>Имя</span>
                <div className="profile-input-wrapper">
                  <UserRound size={18} />
                  <input
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Введите ваше имя"
                  />
                </div>
              </label>

              <label>
                <span>Email</span>
                <div className="profile-input-wrapper">
                  <Mail size={18} />
                  <input value={user.email ?? ''} disabled />
                </div>
              </label>

              <label>
                <span>Роль</span>
                <div className="profile-input-wrapper">
                  <LockKeyhole size={18} />
                  <input value={role} disabled />
                </div>
              </label>

              {error && <p className="form-error">{error}</p>}

              {message && <p className="form-success">{message}</p>}

              <div className="profile-actions">
                <button
                  className="primary-button"
                  onClick={handleSave}
                  disabled={saving}
                >
                  <Save size={17} />
                  {saving ? 'Сохраняем...' : 'Сохранить изменения'}
                </button>

                <button
                  className="secondary-button"
                  onClick={handleSignOut}
                >
                  <LogOut size={17} />
                  Выйти
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="content-card data-principles">
          <Database size={20} />

          <div>
            <h3>Ваши данные</h3>
            <p>
              Профиль связан с вашим аккаунтом Supabase. Результаты диагностики,
              прогресс и достижения будут сохраняться за этим пользователем.
            </p>
          </div>
        </section>
      </div>
    )
  }

  if (kind === 'research') {
    const number = (value: number | null | undefined) => value === null || value === undefined ? '—' : `${Math.round(value * 10) / 10}%`
    return (
      <div className="page">
        <PageHeader
          eyebrow={item.eyebrow}
          title={item.title}
          description={item.description}
        />

        {researchError ? <section className="content-card workspace-notice"><Icon size={36}/><h2>Не удалось получить агрегаты</h2><p>{researchError}</p></section> : !research || research.participants_count === 0 ? <section className="content-card workspace-notice"><Icon size={36}/><h2>Данных для исследования пока нет</h2><p>Когда участники завершат начальную и итоговую диагностику, здесь появятся обезличенные метрики.</p><span className="access-label"><LockKeyhole size={14}/>Ролевой доступ</span></section> : <><section className="metrics-grid"><article className="metric-card"><p>УЧАСТНИКИ</p><strong>{research.participants_count}</strong></article><article className="metric-card"><p>СРЕДНИЙ PRE-TEST</p><strong>{number(research.average_initial_score)}</strong></article><article className="metric-card"><p>СРЕДНЕЕ ИЗМЕНЕНИЕ</p><strong>{research.average_improvement === null ? '—' : `${research.average_improvement > 0 ? '+' : ''}${number(research.average_improvement)}`}</strong></article></section><section className="content-card"><h2>Сравнение категорий</h2><div className="research-rows"><p>Фишинг: {number(research.average_phishing_before)} → {number(research.average_phishing_after)}</p><p>Социальная инженерия: {number(research.average_social_engineering_before)} → {number(research.average_social_engineering_after)}</p><p>Защита аккаунта: {number(research.average_account_security_before)} → {number(research.average_account_security_after)}</p><p>Подозрительные ссылки: {number(research.average_links_before)} → {number(research.average_links_after)}</p><p>Цифровая гигиена: {number(research.average_digital_hygiene_before)} → {number(research.average_digital_hygiene_after)}</p></div><button className="button" onClick={exportResearch}>Экспортировать CSV</button></section></>}

        <section className="content-card data-principles">
          <Database size={20} />

          <div>
            <h3>Приватность прежде всего</h3>

            <p>
              Исследовательский экспорт не содержит email или другие
              идентифицирующие данные участников.
            </p>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow={item.eyebrow}
        title={item.title}
        description={item.description}
      />

      <AdminPanel />
    </div>
  )
}
