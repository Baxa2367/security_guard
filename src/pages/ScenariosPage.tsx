import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Loader2, Search, ShieldAlert, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../contexts/AuthContext'
import { getScenario, getScenarios, type ScenarioCatalogItem, type ScenarioDetail } from '../features/scenarios/scenarioService'
import { aiProvider, type AIFeedback } from '../services/ai'
import { categoryLabels } from '../utils/scoring'
import type { ScenarioCategory } from '../types/database'
import { supabase } from '../lib/supabase'
import { getProgress } from '../features/progress/progressService'
import { useLocale } from '../i18n/LocaleContext'
import { kkCategoryLabels } from '../i18n/scenarioKk'
import { localizeScenario } from '../i18n/scenarioKk'

const difficulty: Record<string, string> = { EASY: 'Базовый', MEDIUM: 'Средний', HARD: 'Сложный' }
const threat: Record<string, string> = { LOW: 'Низкий', MEDIUM: 'Средний', HIGH: 'Высокий', CRITICAL: 'Критический' }

export function ScenariosPage() {
  const { locale, tr } = useLocale()
  const { user } = useAuth()
  const [items, setItems] = useState<ScenarioCatalogItem[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadToken, setReloadToken] = useState(0)
  const [search, setSearch] = useState('')
  const [level, setLevel] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'NEW' | 'COMPLETED'>('ALL')
  const [weakest, setWeakest] = useState<ScenarioCategory | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedCategory = searchParams.get('category')
  const category: ScenarioCategory | 'ALL' = selectedCategory && Object.prototype.hasOwnProperty.call(categoryLabels, selectedCategory)
    ? selectedCategory as ScenarioCategory
    : 'ALL'
  useEffect(() => {
    if (!user) return
    let active = true
    getScenarios(user.id)
      .then((scenarios) => { if (active) { setItems(scenarios); setError('') } })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Не удалось загрузить сценарии.') })
      .finally(() => { if (active) setLoading(false) })
    getProgress(user.id).then((progress) => { if (active) setWeakest(progress.weakest) }).catch(() => undefined)
    return () => { active = false }
  }, [reloadToken, user])
  const categoryName = useCallback((value: ScenarioCategory) => locale === 'kk' ? kkCategoryLabels[value] : categoryLabels[value], [locale])
  const filteredItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase(locale === 'kk' ? 'kk' : 'ru')
    return items.filter((item) => {
      const matchesCategory = category === 'ALL' || item.category === category
      const matchesLevel = level === 'ALL' || item.difficulty === level
      const matchesStatus = statusFilter === 'ALL' || (statusFilter === 'NEW' ? item.attemptCount === 0 : item.attemptCount > 0)
      const localized = localizeScenario(item, locale)
      const searchableText = [localized.title, localized.context, localized.sender, localized.content, localized.learning_objective, categoryName(item.category)].filter(Boolean).join(' ').toLocaleLowerCase(locale === 'kk' ? 'kk' : 'ru')
      return matchesCategory && matchesLevel && matchesStatus && (!query || searchableText.includes(query))
    })
  }, [items, search, category, level, statusFilter, locale, categoryName])
  const recommendation = useMemo(() => {
    const difficultyRank = { EASY: 0, MEDIUM: 1, HARD: 2 }
    const sortForLearning = (left: ScenarioCatalogItem, right: ScenarioCatalogItem) => difficultyRank[left.difficulty] - difficultyRank[right.difficulty] || left.created_at.localeCompare(right.created_at)
    const unseenInWeakest = weakest ? items.filter((item) => item.category === weakest && item.attemptCount === 0).sort(sortForLearning) : []
    const unseen = items.filter((item) => item.attemptCount === 0).sort(sortForLearning)
    const revisit = (weakest ? items.filter((item) => item.category === weakest) : items).sort((left, right) => (left.lastScore ?? 101) - (right.lastScore ?? 101))[0]
    return unseenInWeakest[0] ?? unseen[0] ?? revisit ?? null
  }, [items, weakest])
  const hasFilters = Boolean(search || category !== 'ALL' || level !== 'ALL' || statusFilter !== 'ALL')
  const displayed = (item: ScenarioCatalogItem) => localizeScenario(item, locale)
  const updateCategory = (value: ScenarioCategory | 'ALL') => setSearchParams((params) => {
    if (value === 'ALL') params.delete('category')
    else params.set('category', value)
    return params
  }, { replace: true })
  const resetFilters = () => { setSearch(''); updateCategory('ALL'); setLevel('ALL'); setStatusFilter('ALL') }
  return (
  <div className="page">
    <PageHeader
      eyebrow={tr('ПРАКТИКА', 'ТӘЖІРИБЕ')}
      title={tr('Интерактивные сценарии', 'Интерактивті жағдаяттар')}
      description={tr('Безопасные симуляции реальных цифровых ситуаций. Решения и найденные признаки сохраняются в вашем прогрессе.', 'Нақты цифрлық жағдайлардың қауіпсіз симуляциялары. Шешімдеріңіз бен байқаған белгілеріңіз прогресте сақталады.')}
    />

    {error ? (
      <section className="content-card workspace-notice">
        <AlertTriangle size={32} />

        <h2>
          {tr('Каталог недоступен', 'Каталог қолжетімсіз')}
        </h2>

        <p>
          {error}
        </p>
        <button type="button" className="button" onClick={() => { setError(''); setLoading(true); setReloadToken((value) => value + 1) }}>Попробовать снова</button>
      </section>
    ) : loading ? (
      <section className="content-card workspace-notice">
        <Loader2
          className="spin"
          size={30}
        />

        <p>
          {tr('Загружаем сценарии…', 'Жағдаяттар жүктелуде…')}
        </p>
      </section>
    ) : items.length === 0 ? (
      <section className="content-card workspace-notice"><ShieldAlert size={32} /><h2>{tr('Сценарии пока не добавлены', 'Әзірге жағдаяттар қосылмады')}</h2><p>{tr('Когда администратор опубликует учебные ситуации, они появятся здесь.', 'Әкімші оқу жағдаяттарын жариялаған соң, олар осы жерде көрінеді.')}</p></section>
    ) : (
      <>
      {recommendation && filteredItems.some((item) => item.id === recommendation.id) && <section className="scenario-recommendation"><div className="recommendation-mark"><Sparkles size={20} /></div><div className="recommendation-copy"><p className="eyebrow">{tr('ВАШ СЛЕДУЮЩИЙ ШАГ', 'КЕЛЕСІ ҚАДАМЫҢЫЗ')}</p><h2>{displayed(recommendation).title}</h2><p>{weakest && recommendation.category === weakest ? tr(`Подобран по теме роста: ${categoryLabels[weakest]}.`, `Даму тақырыбы бойынша таңдалды: ${kkCategoryLabels[weakest]}.`) : recommendation.attemptCount === 0 ? tr('Новая ситуация поможет расширить практику.', 'Жаңа жағдаят тәжірибеңізді кеңейтуге көмектеседі.') : tr('Повторите сценарий с самым низким последним результатом и закрепите навык.', 'Соңғы нәтижесі ең төмен сценарийді қайталап, дағдыңызды бекітіңіз.')}</p><div className="recommendation-meta"><span>{categoryName(recommendation.category)}</span><span>{tr(difficulty[recommendation.difficulty], ({EASY:'Бастапқы',MEDIUM:'Орташа',HARD:'Күрделі'})[recommendation.difficulty])}</span>{recommendation.attemptCount > 0 && <span>{tr('Последний результат', 'Соңғы нәтиже')}: {recommendation.lastScore ?? '—'}/100</span>}</div></div><Link className="button" to={`/scenarios/${recommendation.id}`}>{recommendation.attemptCount === 0 ? tr('Начать сценарий', 'Жағдаятты бастау') : tr('Повторить сценарий', 'Жағдаятты қайталау')}<ArrowRight size={16} /></Link></section>}
      <section className="scenario-filters" aria-label={tr('Поиск и фильтры сценариев', 'Жағдаяттарды іздеу және сүзгілеу')}>
        <label className="scenario-search"><Search size={18} /><span className="sr-only">{tr('Поиск сценария', 'Жағдаятты іздеу')}</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={tr('Найти сценарий или тему…', 'Жағдаятты немесе тақырыпты табу…')} /></label>
        <div className="filter-control"><SlidersHorizontal size={17} /><label><span className="sr-only">{tr('Тема', 'Тақырып')}</span><select value={category} onChange={(event) => updateCategory(event.target.value as ScenarioCategory | 'ALL')}><option value="ALL">{tr('Все темы', 'Барлық тақырып')}</option>{Object.keys(categoryLabels).map((value) => <option key={value} value={value}>{categoryName(value as ScenarioCategory)}</option>)}</select></label></div>
        <div className="filter-control"><label><span className="sr-only">{tr('Сложность', 'Деңгей')}</span><select value={level} onChange={(event) => setLevel(event.target.value)}><option value="ALL">{tr('Любая сложность', 'Кез келген деңгей')}</option><option value="EASY">{tr('Базовый', 'Бастапқы')}</option><option value="MEDIUM">{tr('Средний', 'Орташа')}</option><option value="HARD">{tr('Сложный', 'Күрделі')}</option></select></label></div>
        <div className="filter-control"><label><span className="sr-only">{tr('Статус прохождения', 'Өту күйі')}</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'ALL' | 'NEW' | 'COMPLETED')}><option value="ALL">{tr('Любой статус', 'Кез келген күй')}</option><option value="NEW">{tr('Новые', 'Жаңа')}</option><option value="COMPLETED">{tr('Пройденные', 'Өтілген')}</option></select></label></div>
        {hasFilters && <button type="button" className="filter-reset" onClick={resetFilters}><X size={15} />{tr('Сбросить', 'Тазарту')}</button>}
        <span className="scenario-count">{filteredItems.length} из {items.length}</span>
      </section>
      {filteredItems.length === 0 ? <section className="content-card scenario-no-results"><Search size={28} /><h2>{tr('Ничего не найдено', 'Ештеңе табылмады')}</h2><p>{tr('Измените запрос или сбросьте фильтры, чтобы увидеть другие учебные ситуации.', 'Басқа оқу жағдаяттарын көру үшін сұрауды өзгертіңіз немесе сүзгілерді тазалаңыз.')}</p><button type="button" className="button button-secondary" onClick={resetFilters}>{tr('Показать все сценарии', 'Барлық жағдаятты көрсету')}</button></section> : <div className="scenario-grid">
        {filteredItems.map((item) => {
          const visible = displayed(item)
          return (
          <article
            className={`scenario-card${recommendation?.id === item.id ? ' is-recommended' : ''}`}
            key={item.id}
          >
            <div className="scenario-top">
              <div className="feature-icon">
                <ShieldAlert size={20} />
              </div>

            <span>
                {tr(difficulty[item.difficulty], ({ EASY: 'Бастапқы', MEDIUM: 'Орташа', HARD: 'Күрделі' })[item.difficulty])}
              </span>
            </div>

            <div className={`scenario-status${item.attemptCount > 0 ? ' is-complete' : ''}`}>{item.attemptCount > 0 ? <><CheckCircle2 size={14} /> {tr('Последний результат', 'Соңғы нәтиже')}: {item.lastScore ?? '—'}/100</> : <><Sparkles size={14} /> {tr('Новый сценарий', 'Жаңа жағдаят')}</>}</div>
            {item.attemptCount > 1 && <p className="scenario-best-score">{tr('Лучший', 'Үздік')}: {item.bestScore ?? '—'}/100 · {item.attemptCount} {tr('попытки', 'әрекет')}</p>}

            <p className="eyebrow">
              {categoryName(item.category)}
            </p>

            <h2>
              {visible.title}
            </h2>

            <p>
              {visible.context ??
                visible.learning_objective ??
                tr('Учебная симуляция', 'Оқу симуляциясы')}
            </p>

            <Link
              className="text-link"
              to={`/scenarios/${item.id}`}
            >
              {tr('Открыть сценарий', 'Жағдаятты ашу')}
              <ArrowRight size={15} />
            </Link>
          </article>
        )})}
      </div>}
      </>
    )}
  </div>
)
}

export function ScenarioDetailPage() {
  const { locale, tr } = useLocale()
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [scenario, setScenario] = useState<ScenarioDetail | null>(null)
  const [selectedAnswer, setSelectedAnswer] = useState('')
  const [selectedFlags, setSelectedFlags] = useState<string[]>([])
  const [feedback, setFeedback] = useState<AIFeedback | null>(null)
  const [result, setResult] = useState<{ decisionScore: number; redFlagScore: number; overallScore: number; detectedFlags: string[]; missedFlags: string[]; explanation: string | null; correctAction: string } | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => { if (id) getScenario(id).then(setScenario).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Не удалось загрузить сценарий.')) }, [id])
  const question = scenario?.questions[0]
  const toggleFlag = (flagId: string) => setSelectedFlags((value) => value.includes(flagId) ? value.filter((item) => item !== flagId) : [...value, flagId])
  const submit = async () => {
    if (!scenario || !question || !selectedAnswer || !user || !supabase) return
    setSaving(true); setError('')
    try {
      const { data, error: submitError } = await supabase.rpc('submit_scenario_attempt', {
        p_scenario_id: scenario.id,
        p_question_id: question.id,
        p_answer_id: selectedAnswer,
        p_flag_ids: selectedFlags,
      })
      if (submitError) throw submitError
      const saved = data as unknown as { attempt_id: string; decision_score: number; red_flag_score: number; overall_score: number; detected_flags: string[]; missed_flags: string[]; explanation: string | null; correct_action: string }
      const labels = new Map(scenario.flags.map((flag) => [flag.id, flag.description ?? flag.name]))
      const detected = saved.detected_flags.map((id) => labels.get(id) ?? id)
      const missed = saved.missed_flags.map((id) => labels.get(id) ?? id)
      const evaluation = { decisionScore: saved.decision_score, redFlagScore: saved.red_flag_score, overallScore: saved.overall_score, detectedFlags: detected, missedFlags: missed, explanation: saved.explanation, correctAction: saved.correct_action }
      setResult(evaluation)
      const generated = await aiProvider.generateFeedback({ scenarioTitle: scenario.title, category: scenario.category, difficulty: scenario.difficulty, correct: evaluation.decisionScore === 100, detectedFlags: detected, missedFlags: missed, previousMistakes: [] })
      setFeedback(generated)
      const { error: feedbackError } = await supabase.from('ai_feedback').insert({ user_id: user.id, attempt_id: saved.attempt_id, summary: generated.summary, mistakes: generated.mistakes, recommendations: generated.recommendations, next_topic: generated.nextTopic, provider: generated.provider })
      if (feedbackError) setError('Результат сохранён, но обратную связь не удалось записать в историю.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось проверить ответ. Повторите попытку.')
    } finally {
      setSaving(false)
    }
  }
  if (error && !scenario) {
  return (
    <div className="page">
      <PageHeader
        title="Сценарий недоступен"
        description={error}
      />

      <Link className="button" to="/scenarios">
        К каталогу
      </Link>
    </div>
  )
}

if (!scenario) {
  return (
    <div className="page">
      <section className="content-card workspace-notice">
        <Loader2 className="spin" />
        <p>Загружаем сценарий…</p>
      </section>
    </div>
  )
}

const visibleScenario = localizeScenario(scenario, locale)
const categoryTitle = locale === 'kk' ? kkCategoryLabels[scenario.category] : categoryLabels[scenario.category]

if (!question) {
  return (
    <div className="page">
      <PageHeader
        title={scenario.title}
        description="Для этого сценария пока нет вопроса. Обратитесь к администратору."
      />
    </div>
  )
}

return (
  <div className="page narrow">
    <Link className="back-link" to="/scenarios">
      <ArrowLeft size={15} />
      {tr('Все сценарии', 'Барлық жағдаяттар')}
    </Link>

    <p className="eyebrow">
      {categoryTitle} ·{' '}
      {tr(difficulty[scenario.difficulty], ({ EASY: 'Бастапқы', MEDIUM: 'Орташа', HARD: 'Күрделі' })[scenario.difficulty])}
    </p>

    <h1>{visibleScenario.title}</h1>

    <section className="simulation-card">
      <div className="message-app-bar">
        <ShieldAlert size={17} />
        {tr('Учебная симуляция · уровень угрозы:', 'Оқу симуляциясы · қауіп деңгейі:')}{' '}
        {tr(threat[scenario.threat_level ?? 'MEDIUM'], ({ LOW: 'Төмен', MEDIUM: 'Орташа', HIGH: 'Жоғары', CRITICAL: 'Сыни' })[scenario.threat_level ?? 'MEDIUM'])}
      </div>

      <div className="message-bubble">
        <p className="message-sender">
          {scenario.sender ?? 'Уведомление'}
        </p>

        <p>{visibleScenario.content}</p>

        <small>
          {tr('Безопасный учебный пример: ссылки и сообщения не ведут на внешние ресурсы.', 'Қауіпсіз оқу мысалы: сілтемелер мен хабарламалар сыртқы ресурстарға апармайды.')}
        </small>
      </div>

      {!result ? (
        <div className="decision-block">
          <h2>{question.question}</h2>

          <div className="answer-list">
            {question.answers.map((answer) => (
              <button
                className={
                  selectedAnswer === answer.id
                    ? 'is-selected'
                    : ''
                }
                onClick={() =>
                  setSelectedAnswer(answer.id)
                }
                key={answer.id}
              >
                {answer.answer_text}
              </button>
            ))}
          </div>

          <h2 className="flag-heading">
          {tr('Какие признаки риска вы заметили?', 'Қандай қауіп белгілерін байқадыңыз?')}
          </h2>

          <div className="flag-list">
            {scenario.flags.map((flag) => (
              <label key={flag.id}>
                <input
                  type="checkbox"
                  checked={selectedFlags.includes(flag.id)}
                  onChange={() =>
                    toggleFlag(flag.id)
                  }
                />

                <span>
                  {flag.description ?? flag.name}
                </span>
              </label>
            ))}
          </div>

          {error && (
            <p className="form-error">
              {error}
            </p>
          )}

          <button
            className="button submit-scenario"
            disabled={!selectedAnswer || saving}
            onClick={submit}
          >
            {saving
              ? tr('Сохраняем…', 'Сақталуда…')
              : tr('Проверить решение', 'Шешімді тексеру')}

            <ArrowRight size={16} />
          </button>
        </div>
      ) : (
        <div className="scenario-feedback">
          <CheckCircle2 size={28} />
          {error && <p className="form-note" role="status">{error}</p>}

          <p className="eyebrow">
            {result.overallScore >= 70
              ? tr('УГРОЗА РАСПОЗНАНА', 'ҚАУІП АНЫҚТАЛДЫ')
              : tr('РАЗБОР РЕШЕНИЯ', 'ШЕШІМДІ ТАЛДАУ')}
          </p>

          <h2>
            {result.overallScore} / 100
          </h2>

          <p>
            {tr('Решение', 'Шешім')}: {result.decisionScore}% ·{' '}
            {tr('признаки угрозы', 'қауіп белгілері')}: {result.redFlagScore}%
          </p>

          <div className="flag-review-grid" aria-label="Разбор распознанных признаков">
            <section className="flag-review-panel flag-review-found">
              <h3>{tr('Вы заметили', 'Сіз байқадыңыз')}</h3>
              {result.detectedFlags.length ? <ul>{result.detectedFlags.map((flag) => <li key={flag}>{flag}</li>)}</ul> : <p>{tr('Пока ни один признак не отмечен.', 'Әзірге ешбір белгі таңдалмады.')}</p>}
            </section>
            <section className="flag-review-panel flag-review-missed">
              <h3>{tr('Стоило заметить', 'Байқау қажет еді')}</h3>
              {result.missedFlags.length ? <ul>{result.missedFlags.map((flag) => <li key={flag}>{flag}</li>)}</ul> : <p>{tr('Вы отметили все признаки угрозы.', 'Қауіптің барлық белгісін анықтадыңыз.')}</p>}
            </section>
          </div>

          <h3>{tr('Почему', 'Неліктен')}</h3>

          <p>
            {result.explanation}
          </p>

          <h3>{tr('Рекомендованное действие', 'Ұсынылатын әрекет')}</h3>

          <p>
            {result.correctAction}
          </p>

          <h3>{tr('Персональная обратная связь', 'Жеке кері байланыс')}</h3>

          {feedback ? <>
            <p>{feedback.summary}</p>
            {feedback.mistakes.length > 0 && <ul className="feedback-list feedback-mistakes">{feedback.mistakes.map((mistake, index) => <li key={`${index}-${mistake}`}>{mistake}</li>)}</ul>}
            {feedback.recommendations.length > 0 && <ul className="feedback-list">{feedback.recommendations.map((recommendation, index) => <li key={`${index}-${recommendation}`}>{recommendation}</li>)}</ul>}
            <p className="feedback-next-topic">Следующая тема: <strong>{feedback.nextTopic}</strong></p>
          </> : <p className="feedback-pending">{tr('Формируем персональные рекомендации…', 'Жеке ұсыныстар дайындалуда…')}</p>}

          <div className="feedback-actions">
            <button
              className="button button-quiet"
              disabled={saving}
              onClick={() => { setResult(null); setFeedback(null); setSelectedAnswer(''); setSelectedFlags([]); setError('') }}
            >
              {tr('Повторить сценарий', 'Жағдаятты қайталау')}
            </button>

            <button
              className="button"
              disabled={saving}
              onClick={() =>
                navigate('/scenarios')
              }
            >
              {tr('К обучению', 'Оқуға өту')}
            </button>

            <button
              className="button button-quiet"
              disabled={saving}
              onClick={() =>
                navigate('/progress')
              }
            >
              {tr('Мой прогресс', 'Прогресім')}
            </button>
          </div>
        </div>
      )}
    </section>
  </div>
)
}
