import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Loader2,
  ShieldQuestion,
  Sparkles,
  Target,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import type { Database } from '../types/database'
import { useLocale } from '../i18n/LocaleContext'

type AssessmentResult =
  Database['public']['Tables']['assessment_results']['Row']

type ScoreKey =
  | 'phishing_score'
  | 'social_engineering_score'
  | 'account_security_score'
  | 'links_score'
  | 'digital_hygiene_score'

type ScoreItem = {
  key: ScoreKey
  label: string
  shortLabel: string
  value: number
}

const areas = [
  'Фишинг',
  'Социальная инженерия',
  'Подозрительные ссылки',
  'Защита аккаунта',
  'Цифровая гигиена',
]
const kkAreas: Record<string, string> = { 'Фишинг': 'Фишинг', 'Социальная инженерия': 'Әлеуметтік инженерия', 'Подозрительные ссылки': 'Күдікті сілтемелер', 'Защита аккаунта': 'Тіркелгіні қорғау', 'Цифровая гигиена': 'Цифрлық гигиена' }

function localeArea(area: string) {
  return area
}

function getLevel(score: number) {
  if (score < 40) {
    return {
      name: 'Начинающий',
      description:
        'Стоит начать с базовых принципов цифровой безопасности.',
    }
  }

  if (score < 60) {
    return {
      name: 'Базовый',
      description:
        'Основные навыки уже сформированы, но некоторые угрозы требуют дополнительного внимания.',
    }
  }

  if (score < 75) {
    return {
      name: 'Развивающийся',
      description:
        'Вы уже распознаёте многие угрозы, но отдельные сценарии могут представлять сложность.',
    }
  }

  if (score < 90) {
    return {
      name: 'Продвинутый',
      description:
        'Хороший уровень цифровой безопасности. Осталось укрепить отдельные навыки.',
    }
  }

  return {
    name: 'Эксперт',
    description:
      'Вы демонстрируете высокий уровень распознавания распространённых цифровых угроз.',
  }
}

function getWeakestArea(scores: ScoreItem[]) {
  return [...scores].sort((a, b) => a.value - b.value)[0]
}

function ScoreBar({
  label,
  value,
}: {
  label: string
  value: number
}) {
  return (
    <div className="score-row">
      <div className="score-row-header">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>

      <div className="score-bar">
        <div
          className="score-bar-fill"
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  )
}

export function AssessmentPage() {
  const { tr } = useLocale()
  const { user } = useAuth()
  const [hasInitial, setHasInitial] = useState(false)
  useEffect(() => {
    if (!user || !supabase) return
    supabase.from('assessment_sessions').select('id').eq('user_id', user.id).eq('assessment_type', 'INITIAL').eq('status', 'COMPLETED').limit(1).then(({ data }) => setHasInitial(Boolean(data?.length)))
  }, [user])
  return (
    <div className="page">
      <PageHeader
        eyebrow={hasInitial ? tr('ИТОГОВАЯ ДИАГНОСТИКА', 'ҚОРЫТЫНДЫ ДИАГНОСТИКА') : tr('НАЧАЛЬНАЯ ДИАГНОСТИКА', 'БАСТАПҚЫ ДИАГНОСТИКА')}
        title={hasInitial ? tr('Проверьте свой прогресс', 'Прогресіңізді тексеріңіз') : tr('Узнайте свой уровень', 'Деңгейіңізді анықтаңыз')}
        description={hasInitial ? tr('Повторная диагностика покажет, как изменились ваши навыки после практики.', 'Қайта диагностика тәжірибеден кейін дағдыларыңыздың қалай өзгергенін көрсетеді.') : tr('20 ситуационных вопросов покажут сильные стороны и темы, которым стоит уделить внимание.', '20 жағдаяттық сұрақ мықты тұстарыңыз бен назар аудару қажет тақырыптарды анықтайды.')}
      />

      <section className="assessment-intro glass-panel">
        <div className="assessment-icon">
          <ShieldQuestion size={34} />
        </div>

        <div>
            <h2>{hasInitial ? tr('Итоговая диагностика цифровой безопасности', 'Цифрлық қауіпсіздіктің қорытынды диагностикасы') : tr('Диагностика цифровой безопасности', 'Цифрлық қауіпсіздік диагностикасы')}</h2>

          <p>
            {tr('Здесь нет оценок «хорошо» или «плохо». Результат помогает построить подходящее обучение.', 'Мұнда «жақсы» не «жаман» деген баға жоқ. Нәтиже сізге лайық оқу бағытын таңдауға көмектеседі.')}
          </p>

          <div className="assessment-meta">
            <span>
              <ShieldQuestion size={16} />
              {tr('20 вопросов', '20 сұрақ')}
            </span>

            <span>{tr('≈ 10 минут', '≈ 10 минут')}</span>

            <span>{tr('5 тематик', '5 тақырып')}</span>
          </div>
        </div>

        <Link
          className="button"
          to="/assessment/test"
        >
          {hasInitial ? tr('Начать post-test', 'Қорытынды тестті бастау') : tr('Начать', 'Бастау')}
          <ArrowRight size={17} />
        </Link>
      </section>

      <section className="content-card">
        <p className="eyebrow">{tr('ЧТО МЫ ПРОВЕРИМ', 'НЕНІ ТЕКСЕРЕМІЗ')}</p>

        <h2>{tr('Навыки для повседневных ситуаций', 'Күнделікті жағдайларға арналған дағдылар')}</h2>

        <div className="area-list">
          {areas.map((area, index) => (
            <div key={area}>
              <b>{`0${index + 1}`}</b>
              <span>{tr(localeArea(area), kkAreas[area] ?? area)}</span>
              <CheckCircle2 size={16} />
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

export function AssessmentResultsPage() {
  const { tr } = useLocale()
  const { user } = useAuth()

  const [result, setResult] =
    useState<AssessmentResult | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const client = supabase

    if (!client || !user) {
      setLoading(false)
      return
    }

    let active = true

    const loadResult = async () => {
      try {
        setLoading(true)
        setError(null)

        const { data, error: resultError } =
          await client
            .from('assessment_results')
            .select(
              'id, session_id, user_id, overall_score, phishing_score, social_engineering_score, account_security_score, links_score, digital_hygiene_score, created_at',
            )
            .eq('user_id', user.id)
            .order('created_at', {
              ascending: false,
            })
            .limit(1)
            .maybeSingle()

        if (resultError) {
          throw resultError
        }

        if (!active) return

        setResult(data)
      } catch (err) {
        console.error(err)

        if (!active) return

        setError(
          err instanceof Error
            ? err.message
            : 'Не удалось загрузить результат.',
        )
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void loadResult()

    return () => {
      active = false
    }
  }, [user])

  if (loading) {
    return (
      <div className="page narrow">
        <section className="content-card result-placeholder">
          <Loader2
            size={32}
            className="animate-spin"
          />

          <h2>{tr('Загружаем результат', 'Нәтиже жүктелуде')}</h2>

          <p>
            {tr('Получаем результаты вашей диагностики.', 'Диагностика нәтижелерін алып жатырмыз.')}
          </p>
        </section>
      </div>
    )
  }

  if (error) {
    return (
      <div className="page narrow">
        <section className="content-card result-placeholder">
          <ShieldQuestion size={36} />

          <h2>{tr('Не удалось загрузить результат', 'Нәтиже жүктелмеді')}</h2>

          <p>{error}</p>

          <Link
            className="button"
            to="/assessment"
          >
            {tr('Вернуться к диагностике', 'Диагностикаға оралу')}
          </Link>
        </section>
      </div>
    )
  }

  if (!result) {
    return (
      <div className="page narrow">
        <PageHeader
          eyebrow={tr('РЕЗУЛЬТАТ ДИАГНОСТИКИ', 'ДИАГНОСТИКА НӘТИЖЕСІ')}
          title={tr('Диагностика ещё не пройдена', 'Диагностикадан әлі өтпедіңіз')}
          description={tr('Сначала ответьте на ситуационные вопросы, чтобы CyberGuard AI мог определить ваш текущий уровень.', 'Алдымен сұрақтарға жауап беріңіз, сонда CyberGuard AI қазіргі деңгейіңізді анықтайды.')}
        />

        <section className="content-card result-placeholder">
          <ShieldQuestion size={35} />

          <h2>
            {tr('Узнайте свой Cyber Security Score', 'Cyber Security Score деңгейіңізді біліңіз')}
          </h2>

          <p>
            {tr('После прохождения диагностики здесь появятся общий балл, показатели по пяти направлениям и персональная рекомендация.', 'Диагностикадан кейін жалпы ұпай, бес бағыттағы көрсеткіштер және жеке ұсыныс осында көрсетіледі.')}
          </p>

          <Link
            className="button"
            to="/assessment/test"
          >
            {tr('Начать диагностику', 'Диагностиканы бастау')}
            <ArrowRight size={17} />
          </Link>
        </section>
      </div>
    )
  }

  const overallScore = result.overall_score ?? 0

  const scores: ScoreItem[] = [
    {
      key: 'phishing_score', label: tr('Фишинг', 'Фишинг'), shortLabel: tr('Фишинг', 'Фишинг'),
      value: result.phishing_score ?? 0,
    },
    {
      key: 'social_engineering_score',
      label: tr('Социальная инженерия', 'Әлеуметтік инженерия'), shortLabel: tr('Соц. инженерия', 'Әлеум. инженерия'),
      value: result.social_engineering_score ?? 0,
    },
    {
      key: 'account_security_score',
      label: tr('Защита аккаунта', 'Тіркелгіні қорғау'), shortLabel: tr('Аккаунт', 'Тіркелгі'),
      value: result.account_security_score ?? 0,
    },
    {
      key: 'links_score',
      label: tr('Подозрительные ссылки', 'Күдікті сілтемелер'), shortLabel: tr('Ссылки', 'Сілтемелер'),
      value: result.links_score ?? 0,
    },
    {
      key: 'digital_hygiene_score',
      label: tr('Цифровая гигиена', 'Цифрлық гигиена'), shortLabel: tr('Гигиена', 'Гигиена'),
      value: result.digital_hygiene_score ?? 0,
    },
  ]

  const level = getLevel(overallScore)
  const weakestArea = getWeakestArea(scores)

  return (
    <div className="page">
      <PageHeader
        eyebrow={tr('РЕЗУЛЬТАТ ДИАГНОСТИКИ', 'ДИАГНОСТИКА НӘТИЖЕСІ')}
        title='Cyber Security Score'
        description={tr('Результат показывает текущий уровень навыков цифровой безопасности и помогает определить направление дальнейшего обучения.', 'Нәтиже цифрлық қауіпсіздік дағдыларыңыздың деңгейін көрсетіп, келесі оқу бағытын таңдауға көмектеседі.')}
      />

      <section className="score-overview glass-panel">
        <div className="score-main">
          <div className="score-circle">
            <span>{overallScore}</span>
            <small>/ 100</small>
          </div>

          <div>
            <p className="eyebrow">
              {tr('ТЕКУЩИЙ УРОВЕНЬ', 'ҚАЗІРГІ ДЕҢГЕЙ')}
            </p>

            <h2>{tr(level.name, ({ Начинающий: 'Бастапқы', Базовый: 'Негізгі', Развивающийся: 'Дамушы', Продвинутый: 'Жетілдірілген', Эксперт: 'Сарапшы' } as Record<string, string>)[level.name] ?? level.name)}</h2>

            <p>{tr(level.description, ({ 'Стоит начать с базовых принципов цифровой безопасности.': 'Цифрлық қауіпсіздіктің негізгі қағидаларынан бастаған жөн.', 'Основные навыки уже сформированы, но некоторые угрозы требуют дополнительного внимания.': 'Негізгі дағдылар қалыптасқан, бірақ кейбір қауіптерге қосымша назар аудару қажет.', 'Вы уже распознаёте многие угрозы, но отдельные сценарии могут представлять сложность.': 'Көптеген қауіптерді танисыз, бірақ кейбір жағдаяттар қиындық тудыруы мүмкін.', 'Хороший уровень цифровой безопасности. Осталось укрепить отдельные навыки.': 'Цифрлық қауіпсіздік деңгейіңіз жақсы. Кейбір дағдыларды нығайту керек.', 'Вы демонстрируете высокий уровень распознавания распространённых цифровых угроз.': 'Кең таралған цифрлық қауіптерді тану деңгейіңіз жоғары.' } as Record<string, string>)[level.description] ?? level.description)}</p>
          </div>
        </div>

        <div className="score-status">
          <CheckCircle2 size={20} />

          <span>
            {tr('Диагностика завершена', 'Диагностика аяқталды')}
          </span>
        </div>
      </section>

      <section className="result-grid">
        <div className="content-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{tr('ПРОФИЛЬ НАВЫКОВ', 'ДАҒДЫЛАР ПРОФИЛІ')}</p>

              <h2>{tr('Результаты по направлениям', 'Бағыттар бойынша нәтижелер')}</h2>
            </div>

            <BarChart3 size={22} />
          </div>

          <div className="score-list">
            {scores.map((score) => (
              <ScoreBar
                key={score.key}
                label={score.label}
                value={score.value}
              />
            ))}
          </div>
        </div>

        <div className="content-card recommendation-card">
          <div className="recommendation-icon">
            <Target size={22} />
          </div>

          <p className="eyebrow">
            {tr('ЗОНА РАЗВИТИЯ', 'ДАМУ БАҒЫТЫ')}
          </p>

          <h2>{weakestArea.label}</h2>

          <Link
            className="button"
            to="/scenarios"
          >
            {tr('Перейти к обучению', 'Оқуға өту')}
            <ArrowRight size={17} />
          </Link>
        </div>
      </section>

      <section className="content-card">
        <div className="section-heading">
          <div>
            <p className="eyebrow">{tr('СЛЕДУЮЩИЙ ШАГ', 'КЕЛЕСІ ҚАДАМ')}</p>

            <h2>
              {tr('Персональное обучение', 'Жеке оқу жоспары')}
            </h2>
          </div>

          <Sparkles size={22} />
        </div>

        <p>
          {tr('Теперь CyberGuard AI может предложить ситуационные сценарии с учётом ваших результатов. Проходите их, анализируйте ошибки и постепенно повышайте свой уровень цифровой безопасности.', 'Енді CyberGuard AI нәтижелеріңізге сай жағдаяттарды ұсына алады. Оларды орындап, қателерді талдаңыз және цифрлық қауіпсіздік деңгейіңізді біртіндеп арттырыңыз.')}
        </p>

        <div className="action-row">
          <Link
            className="button"
            to="/scenarios"
          >
            {tr('Открыть сценарии', 'Жағдаяттарды ашу')}
            <ArrowRight size={17} />
          </Link>

          <Link
            className="button button-secondary"
            to="/dashboard"
          >
            {tr('Вернуться на dashboard', 'Басқару бетіне оралу')}
          </Link>
        </div>
      </section>
    </div>
  )
}
