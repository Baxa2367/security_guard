import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import type {
  Database,
  ScenarioCategory,
  AssessmentType,
} from '../types/database'
import { useLocale } from '../i18n/LocaleContext'
import { kkCategoryLabels, localizeScenario } from '../i18n/scenarioKk'

type ScenarioRow =
  Database['public']['Tables']['scenarios']['Row']

type AssessmentQuestion = {
  id: string
  scenario_id: string
  question: string
  question_type: 'SINGLE_CHOICE' | 'MULTI_CHOICE'
  sort_order: number
  scenario: Pick<ScenarioRow, 'id' | 'title' | 'category' | 'context' | 'sender' | 'sender_avatar' | 'content' | 'threat_level' | 'learning_objective'>
  answers: Array<{ id: string; question_id: string; answer_text: string; sort_order: number }>
}

type AssessmentDraft = {
  saved_at: number
  session_id: string
  assessment_type: AssessmentType
  current_index: number
  answers: Record<string, string>
  questions: AssessmentQuestion[]
}

function getDraftKey(userId: string) {
  return `cyberguard-assessment-draft:${userId}`
}

function readAssessmentDraft(userId: string): AssessmentDraft | null {
  try {
    const serialized = sessionStorage.getItem(getDraftKey(userId))
    if (!serialized) return null
    const draft = JSON.parse(serialized) as Partial<AssessmentDraft>
    const validQuestions = Array.isArray(draft.questions) && draft.questions.length === 20 && draft.questions.every((question) =>
      typeof question?.id === 'string' && typeof question?.question === 'string' &&
      question.scenario && typeof question.scenario.title === 'string' &&
      Array.isArray(question.answers) && question.answers.length > 0,
    )
    const validAnswers = draft.answers && typeof draft.answers === 'object' && !Array.isArray(draft.answers) &&
      Object.entries(draft.answers).every(([questionId, answerId]) =>
        draft.questions?.some((question) => question.id === questionId && question.answers.some((answer) => answer.id === answerId)),
      )
    if (
      typeof draft.session_id !== 'string' ||
      !['INITIAL', 'FINAL'].includes(draft.assessment_type ?? '') ||
      !Number.isInteger(draft.current_index) || draft.current_index! < 0 || draft.current_index! >= 20 ||
      typeof draft.saved_at !== 'number' || Date.now() - draft.saved_at > 12 * 60 * 60 * 1000 ||
      !validQuestions || !validAnswers
    ) {
      sessionStorage.removeItem(getDraftKey(userId))
      return null
    }
    return draft as AssessmentDraft
  } catch {
    return null
  }
}

type ScoreCategory =
  | 'PHISHING'
  | 'SOCIAL_ENGINEERING'
  | 'ACCOUNT_SECURITY'
  | 'LINKS'
  | 'DIGITAL_HYGIENE'

const CATEGORY_LABELS: Record<ScoreCategory, string> = {
  PHISHING: 'Фишинг',
  SOCIAL_ENGINEERING: 'Социальная инженерия',
  ACCOUNT_SECURITY: 'Защита аккаунта',
  LINKS: 'Подозрительные ссылки',
  DIGITAL_HYGIENE: 'Цифровая гигиена',
}

function getScoreCategory(
  category: ScenarioCategory,
): ScoreCategory {
  switch (category) {
    case 'PHISHING':
      return 'PHISHING'

    case 'SOCIAL_ENGINEERING':
      return 'SOCIAL_ENGINEERING'

    case 'ACCOUNT_SECURITY':
      return 'ACCOUNT_SECURITY'

    case 'FAKE_WEBSITE':
    case 'SCAM':
      return 'LINKS'

    case 'DIGITAL_HYGIENE':
      return 'DIGITAL_HYGIENE'
  }
}

function getThreatLabel(
  threatLevel: ScenarioRow['threat_level'],
) {
  switch (threatLevel) {
    case 'LOW':
      return 'Низкий риск'

    case 'MEDIUM':
      return 'Средний риск'

    case 'HIGH':
      return 'Высокий риск'

    case 'CRITICAL':
      return 'Критический риск'

    default:
      return 'Уровень угрозы не определён'
  }
}

function getThreatClass(
  threatLevel: ScenarioRow['threat_level'],
) {
  switch (threatLevel) {
    case 'LOW':
      return 'threat-low'

    case 'MEDIUM':
      return 'threat-medium'

    case 'HIGH':
      return 'threat-high'

    case 'CRITICAL':
      return 'threat-critical'

    default:
      return ''
  }
}

export function AssessmentTestPage() {
  const { locale, tr } = useLocale()
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()

  const [questions, setQuestions] = useState<
    AssessmentQuestion[]
  >([])

  const [currentIndex, setCurrentIndex] = useState(0)

  const [answers, setAnswers] = useState<
    Record<string, string>
  >({})

  const [sessionId, setSessionId] =
    useState<string | null>(null)
  const [assessmentType, setAssessmentType] = useState<AssessmentType>('INITIAL')
  const [restoredDraft, setRestoredDraft] = useState(false)

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const currentQuestion = questions[currentIndex]

  const progress = useMemo(() => {
    if (!questions.length) return 0

    return Math.round(
      ((currentIndex + 1) / questions.length) * 100,
    )
  }, [currentIndex, questions.length])

  useEffect(() => {
    if (authLoading) return

    if (!user) {
      navigate('/login', { replace: true })
      return
    }

    const client = supabase

    if (!client) return

    let active = true

    const loadAssessment = async () => {
      try {
        setError(null)

        const draft = readAssessmentDraft(user.id)
        if (draft) {
          if (!active) return
          setSessionId(draft.session_id)
          setAssessmentType(draft.assessment_type)
          setQuestions(draft.questions)
          setCurrentIndex(draft.current_index)
          setAnswers(draft.answers)
          setRestoredDraft(true)
          return
        }

        setRestoredDraft(false)

        const { data, error: startError } = await client.rpc('start_assessment')
        if (startError) throw startError
        const started = data as unknown as { session_id: string; assessment_type: AssessmentType; questions: AssessmentQuestion[] }
        if (!started?.session_id || started.questions?.length !== 20) {
          throw new Error('Сервер вернул неполный набор диагностических вопросов.')
        }

        if (!active) return

        setSessionId(started.session_id)
        setAssessmentType(started.assessment_type)
        setQuestions(started.questions)
        setCurrentIndex(0)
        setAnswers({})
      } catch (err) {
        console.error(
          'Ошибка загрузки диагностики:',
          err,
        )

        if (!active) return

        setError(
          err instanceof Error
            ? err.message
            : 'Не удалось загрузить диагностику.',
        )
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void loadAssessment()

    return () => {
      active = false
    }
  }, [authLoading, navigate, user])

  useEffect(() => {
    if (!user || !sessionId || questions.length !== 20) return
    const draft: AssessmentDraft = {
      saved_at: Date.now(),
      session_id: sessionId,
      assessment_type: assessmentType,
      current_index: currentIndex,
      answers,
      questions,
    }
    try {
      sessionStorage.setItem(getDraftKey(user.id), JSON.stringify(draft))
    } catch {
      // The assessment remains usable if browser storage is unavailable.
    }
  }, [user, sessionId, assessmentType, currentIndex, answers, questions])

  const handleAnswer = (answerId: string) => {
    if (
      !currentQuestion ||
      submitting
    ) {
      return
    }

    setError(null)

    setAnswers((previous) => ({
      ...previous,
      [currentQuestion.id]: answerId,
    }))
  }

  const finishAssessment = async () => {
    const client = supabase

    if (
      !client ||
      !user ||
      !sessionId
    ) {
      setError(
        'Не удалось определить сессию диагностики.',
      )
      return
    }

    try {
      setSubmitting(true)
      setError(null)

      /*
       * Проверяем, что пользователь ответил
       * на все 20 ситуаций.
       */
      const unanswered =
        questions.filter(
          (question) =>
            !answers[question.id],
        )

      if (unanswered.length > 0) {
        setError(
          `Необходимо ответить на все вопросы. Осталось: ${unanswered.length}.`,
        )
        setSubmitting(false)
        return
      }

      const submittedAnswers = questions.map((question) => ({
        question_id: question.id,
        answer_id: answers[question.id],
      }))
      const { error: submitError } = await client.rpc('submit_assessment', {
        p_session_id: sessionId,
        p_answers: submittedAnswers,
      })
      if (submitError) throw submitError

      try {
        sessionStorage.removeItem(getDraftKey(user.id))
      } catch {
        // Clearing a draft is best-effort after the server saved the result.
      }

      /*
       * Переходим только после успешной записи.
       */
      navigate(
        '/assessment/results',
        {
          replace: true,
        },
      )
    } catch (err) {
      console.error(
        'Ошибка завершения диагностики:',
        err,
      )

      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось сохранить результат.',
      )

      setSubmitting(false)
    }
  }

  const handleNext = () => {
    if (!currentQuestion) return

    if (
      !answers[currentQuestion.id]
    ) {
      setError(
        'Выберите один из вариантов ответа.',
      )
      return
    }

    setError(null)

    if (
      currentIndex ===
      questions.length - 1
    ) {
      void finishAssessment()
      return
    }

    setCurrentIndex(
      (previous) => previous + 1,
    )
  }

  const handleBack = () => {
    if (
      currentIndex === 0 ||
      submitting
    ) {
      return
    }

    setError(null)

    setCurrentIndex(
      (previous) => previous - 1,
    )
  }

  if (!supabase && !authLoading) {
    return (
      <div className="page narrow">
        <section className="content-card result-placeholder">
          <ShieldQuestion size={36} />
          <h2>Supabase не настроен</h2>
          <p>Добавьте параметры подключения в файл .env и перезапустите сайт.</p>
        </section>
      </div>
    )
  }

  if (authLoading || loading) {
    return (
      <div className="page">
        <section className="content-card result-placeholder">
          <Loader2
            size={32}
            className="animate-spin"
          />

          <h2>
            Подготавливаем диагностику
          </h2>

          <p>
            Формируем индивидуальный
            набор ситуационных вопросов.
          </p>
        </section>
      </div>
    )
  }

  if (
    error &&
    !questions.length
  ) {
    return (
      <div className="page narrow">
        <section className="content-card result-placeholder">
          <ShieldQuestion size={36} />

          <h2>
            Не удалось запустить диагностику
          </h2>

          <p>{error}</p>

          <button
            className="button"
            onClick={() =>
              window.location.reload()
            }
          >
            Повторить
          </button>
        </section>
      </div>
    )
  }

  if (!currentQuestion) {
    return null
  }

  const selectedAnswerId =
    answers[currentQuestion.id]

  const isLast =
    currentIndex ===
    questions.length - 1

  const scoreCategory =
    getScoreCategory(
      currentQuestion.scenario.category,
    )
 const scenario = currentQuestion.scenario
 const visibleScenario = localizeScenario(scenario, locale)
 const categoryLabel = locale === 'kk' ? kkCategoryLabels[scenario.category] : CATEGORY_LABELS[scoreCategory]


return (
  <div className="page narrow">
    {restoredDraft && <div className="assessment-resume-note" role="status"><ShieldCheck size={17} /> {tr(`Продолжаем сохранённую диагностику с вопроса ${currentIndex + 1} из ${questions.length}.`, `Сақталған диагностиканы ${questions.length} сұрақтың ${currentIndex + 1}-сынан жалғастырамыз.`)}</div>}
    <div className="assessment-test-header">
      <div>
        <p className="eyebrow">
          {assessmentType === 'INITIAL' ? tr('НАЧАЛЬНАЯ ДИАГНОСТИКА', 'БАСТАПҚЫ ДИАГНОСТИКА') : tr('ИТОГОВАЯ ДИАГНОСТИКА', 'ҚОРЫТЫНДЫ ДИАГНОСТИКА')}
        </p>

        <h1>
          {tr(`Ситуация ${currentIndex + 1} из ${questions.length}`, `${questions.length} жағдаяттың ${currentIndex + 1}-сі`)}
        </h1>
      </div>

      <span className="assessment-progress-value">
        {progress}%
      </span>
    </div>

    <div className="assessment-progress">
      <div
        className="assessment-progress-bar"
        style={{
          width: `${progress}%`,
        }}
      />
    </div>

    <section className="content-card assessment-question-card">
      <div className="scenario-question-meta">
        <span>
          {categoryLabel}
        </span>

        {currentQuestion.scenario.threat_level && (
          <span
            className={`threat-badge ${getThreatClass(
              currentQuestion.scenario.threat_level,
            )}`}
          >
            {getThreatLabel(
              currentQuestion.scenario.threat_level,
            )}
          </span>
        )}
      </div>

      <h2>
        {visibleScenario.title}
      </h2>

      {visibleScenario.context && (
        <div className="scenario-context">
          <div className="scenario-context-title">
            <Clock3 size={16} />
            {tr('Ситуация', 'Жағдаят')}
          </div>

          <p>
            {visibleScenario.context}
          </p>
        </div>
      )}

      <div className="scenario-message">
        <div className="scenario-message-header">
          <div className="scenario-avatar">
            {currentQuestion.scenario.sender_avatar ? (
              <img
                src={currentQuestion.scenario.sender_avatar}
                alt=""
              />
            ) : (
              <ShieldAlert size={20} />
            )}
          </div>

          <div>
            <strong>
              {visibleScenario.sender || tr('Неизвестный отправитель', 'Белгісіз жіберуші')}
            </strong>

            <span>
              {tr('Сообщение / уведомление', 'Хабарлама / ескерту')}
            </span>
          </div>
        </div>

        <div className="scenario-message-content">
          {visibleScenario.content}
        </div>
      </div>

      <div className="scenario-decision">
        <p className="eyebrow">
          {tr('ВАШЕ РЕШЕНИЕ', 'СІЗДІҢ ШЕШІМІҢІЗ')}
        </p>

        <h3>
          {currentQuestion.question}
        </h3>
      </div>

      <div className="assessment-answers">
        {currentQuestion.answers.map((answer) => {
          const selected =
            answer.id === selectedAnswerId

          return (
            <button
              key={answer.id}
              type="button"
              className={`assessment-answer ${
                selected ? 'is-selected' : ''
              }`}
              onClick={() =>
                handleAnswer(answer.id)
              }
            >
              <span className="assessment-answer-radio">
                {selected && (
                  <CheckCircle2 size={18} />
                )}
              </span>

              <span>
                {answer.answer_text}
              </span>
            </button>
          )
        })}
      </div>

      {error && (
        <p className="form-error">
          {error}
        </p>
      )}

      <div className="assessment-navigation">
        <button
          type="button"
          className="button button-secondary"
          onClick={handleBack}
          disabled={
            currentIndex === 0 ||
            submitting
          }
        >
          <ArrowLeft size={17} />
          {tr('Назад', 'Артқа')}
        </button>

        <button
          type="button"
          className="button"
          onClick={handleNext}
          disabled={submitting}
        >
          {submitting ? (
            <>
              <Loader2
                size={17}
                className="animate-spin"
              />
              {tr('Сохраняем...', 'Сақталуда...')}
            </>
          ) : (
            <>
              {isLast
                ? tr('Завершить диагностику', 'Диагностиканы аяқтау')
                : tr('Следующая ситуация', 'Келесі жағдаят')}

              <ArrowRight size={17} />
            </>
          )}
        </button>
      </div>

      <div className="assessment-integrity-note">
        <ShieldCheck size={15} />

        <span>
          {tr('Ваш ответ фиксируется как часть диагностической сессии.', 'Жауабыңыз диагностикалық сессия аясында сақталады.')}
        </span>
      </div>
    </section>
  </div>
)}
