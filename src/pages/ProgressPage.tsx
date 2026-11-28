import { ArrowRight, Award, BarChart3, ChartNoAxesCombined, LockKeyhole, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../contexts/AuthContext'
import { getProgress, type ProgressSnapshot } from '../features/progress/progressService'
import { categoryLabels } from '../utils/scoring'
import { useLocale } from '../i18n/LocaleContext'
import { kkCategoryLabels } from '../i18n/scenarioKk'

const kkAchievements: Record<string, { title: string; description: string }> = {
  'first-defense': { title: 'Алғашқы қорғаныс', description: 'Алғашқы оқу жағдаятын аяқтаңыз.' },
  'steady-practice': { title: 'Тұрақты тәжірибе', description: 'Бес оқу жағдаятын аяқтаңыз.' },
  'phishing-hunter': { title: 'Фишинг аңшысы', description: 'Фишинг туралы 10 жағдаятты дұрыс шешіңіз.' },
  'social-engineering-detector': { title: 'Манипуляцияны анықтаушы', description: 'Әлеуметтік инженерия туралы 10 жағдаятты дұрыс шешіңіз.' },
  'perfect-scenario': { title: 'Мінсіз талдау', description: 'Бір жағдаятта қауіп пен оның барлық белгілерін анықтаңыз.' },
  'cyber-guardian': { title: 'Киберқорғаушы', description: 'Диагностикадан кемінде 90 ұпай алыңыз.' },
  'learning-streak': { title: 'Оқу ырғағы', description: 'Үш күн қатарынан оқыңыз.' },
}
const kkProgressCategories: Record<string, string> = { 'Фишинг': 'Фишинг', 'Социальная инженерия': 'Әлеуметтік инженерия', 'Защита аккаунта': 'Тіркелгіні қорғау', 'Подозрительные ссылки': 'Күдікті сілтемелер', 'Цифровая гигиена': 'Цифрлық гигиена' }

export function ProgressPage() {
  const { locale, tr } = useLocale()
  const { user } = useAuth()
  const [data, setData] = useState<ProgressSnapshot | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) return
    getProgress(user.id)
      .then(setData)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Не удалось загрузить прогресс.'))
  }, [user])

  const entries = data ? Object.entries(data.scores).filter(([, score]) => score > 0) : []
  const categoryName = (category: keyof typeof categoryLabels) => locale === 'kk' ? kkCategoryLabels[category] : categoryLabels[category]
  const chartData = entries.map(([category, score]) => ({ category: categoryName(category as keyof typeof categoryLabels), score }))
  const hasData = data && (data.overall !== null || data.completed > 0)

  return (
    <div className="page">
      <PageHeader eyebrow={tr('ДИНАМИКА', 'ДИНАМИКА')} title={tr('Ваш прогресс', 'Прогресіңіз')} description={tr('Отслеживайте результаты диагностики, практику по темам и личные достижения.', 'Диагностика нәтижелерін, тақырыптар бойынша тәжірибені және жеке жетістіктерді бақылаңыз.')} />

      {error ? (
        <section className="content-card workspace-notice"><ChartNoAxesCombined /><h2>{tr('Данные пока недоступны', 'Деректер әзірге қолжетімсіз')}</h2><p>{error}</p><button className="button" onClick={() => { setError(''); if (user) getProgress(user.id).then(setData).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Не удалось загрузить прогресс.')) }}>{tr('Загрузить снова', 'Қайталап жүктеу')}</button></section>
      ) : !data ? (
        <section className="content-card workspace-notice"><span className="loading-orb" /><p>{tr('Загружаем ваш прогресс…', 'Прогресіңіз жүктелуде…')}</p></section>
      ) : !hasData ? (
        <section className="content-card progress-empty"><ChartNoAxesCombined size={36} /><h2>{tr('Начните с короткой диагностики', 'Қысқа диагностикадан бастаңыз')}</h2><p>{tr('Она покажет текущий уровень навыков. После этого здесь появятся рекомендации, результаты по темам и история практики.', 'Ол қазіргі дағдылар деңгейін көрсетеді. Содан кейін мұнда ұсыныстар, тақырыптар бойынша нәтижелер және тәжірибе тарихы пайда болады.')}</p><Link className="button" to="/assessment">{tr('Пройти диагностику', 'Диагностикадан өту')}</Link><Link className="text-link" to="/scenarios">{tr('Сначала попробовать сценарий', 'Алдымен жағдаятты байқап көру')}</Link></section>
      ) : (
        <>
          <section className="metrics-grid">
            <article className="metric-card"><p>{tr('УРОВЕНЬ ПО ДИАГНОСТИКЕ', 'ДИАГНОСТИКА ДЕҢГЕЙІ')}</p><strong>{data.overall ?? '—'}{data.overall !== null && <small>/100</small>}</strong><span>{tr('последний завершённый результат', 'соңғы аяқталған нәтиже')}</span></article>
            <article className="metric-card"><p>{tr('СРЕДНИЙ БАЛЛ ПРАКТИКИ', 'ОРТАША ЖАТТЫҒУ ҰПАЙЫ')}</p><strong>{data.averageScenario ?? '—'}{data.averageScenario !== null && <small>%</small>}</strong><span>{tr('по завершённым сценариям', 'аяқталған жағдаяттар бойынша')}</span></article>
            <article className="metric-card"><p>{tr('ЗАВЕРШЕНО СЦЕНАРИЕВ', 'АЯҚТАЛҒАН ЖАҒДАЯТТАР')}</p><strong>{data.completed}</strong><span>{tr('учебных ситуаций', 'оқу жағдаяттары')}</span></article>
          </section>

          <section className="progress-grid">
            <article className="content-card progress-chart">
              <div className="card-title"><div><p className="eyebrow">{tr('ПРОФИЛЬ НАВЫКОВ', 'ДАҒДЫЛАР ПРОФИЛІ')}</p><h2>{tr('Результаты по темам', 'Тақырыптар бойынша нәтижелер')}</h2></div><BarChart3 /></div>
              {chartData.length ? <div className="progress-recharts"><ResponsiveContainer width="100%" height={260}><BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}><CartesianGrid stroke="#28404f" strokeDasharray="3 3" /><XAxis dataKey="category" tick={{ fill: '#aac1cd', fontSize: 11 }} interval={0} /><YAxis domain={[0, 100]} tick={{ fill: '#aac1cd', fontSize: 11 }} /><Tooltip contentStyle={{ background: '#101e2a', border: '1px solid #2b4759', borderRadius: 10, color: '#eaf7fd' }} formatter={(value) => [`${value}%`, tr('Результат', 'Нәтиже')]} /><Bar dataKey="score" fill="#56d3fa" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div> : <p className="progress-hint">{tr('Результаты по темам появятся после диагностики.', 'Тақырыптар бойынша нәтижелер диагностикадан кейін көрсетіледі.')}</p>}
              {entries.map(([category, score]) => <div className="score-row" key={category}><div className="score-row-header"><span>{categoryName(category as keyof typeof categoryLabels)}</span><strong>{score}%</strong></div><div className="score-bar"><div className="score-bar-fill" style={{ width: `${score}%` }} /></div></div>)}
            </article>

            <article className="content-card progress-chart">
              <div className="card-title"><div><p className="eyebrow">{tr('ПОСЛЕДНИЕ ПОПЫТКИ', 'СОҢҒЫ ӘРЕКЕТТЕР')}</p><h2>{tr('История практики', 'Тәжірибе тарихы')}</h2></div><ChartNoAxesCombined /></div>
              {data.history.length ? <div className="progress-recharts"><ResponsiveContainer width="100%" height={260}><LineChart data={data.history} margin={{ top: 12, right: 12, left: -18, bottom: 4 }}><CartesianGrid stroke="#28404f" strokeDasharray="3 3" /><XAxis dataKey="date" tick={{ fill: '#aac1cd', fontSize: 11 }} /><YAxis domain={[0, 100]} tick={{ fill: '#aac1cd', fontSize: 11 }} /><Tooltip contentStyle={{ background: '#101e2a', border: '1px solid #2b4759', borderRadius: 10, color: '#eaf7fd' }} formatter={(value) => [`${value}%`, tr('Баллы', 'Ұпайлар')]} /><Line type="monotone" dataKey="score" stroke="#73dfbc" strokeWidth={3} dot={{ fill: '#73dfbc', stroke: '#10232a', strokeWidth: 2, r: 4 }} activeDot={{ r: 6 }} /></LineChart></ResponsiveContainer></div> : <div className="progress-hint"><p>{tr('Здесь будет динамика баллов после прохождения сценариев.', 'Сценарийлерден өткеннен кейін ұпай динамикасы осында көрсетіледі.')}</p><Link className="text-link" to="/scenarios">{tr('Перейти к практике', 'Тәжірибеге өту')}</Link></div>}
              <p className="chart-caption">Каждая точка — одна завершённая учебная попытка.</p>
            </article>
          </section>

          <section className="content-card comparison-section">
            <div className="card-title"><div><p className="eyebrow">{tr('ЭФФЕКТ ОБУЧЕНИЯ', 'ОҚУ ӘСЕРІ')}</p><h2>{tr('Диагностика до и после', 'Оқуға дейінгі және кейінгі диагностика')}</h2></div><TrendingUp /></div>
            {data.comparison.initial !== null && data.comparison.final !== null ? (
              <>
                <div className="comparison-summary">
                  <div className="comparison-score"><span>{tr('До обучения', 'Оқуға дейін')}</span><strong>{data.comparison.initial}<small>/100</small></strong></div>
                  <ArrowRight className="comparison-arrow" aria-hidden="true" />
                  <div className="comparison-score"><span>{tr('После обучения', 'Оқудан кейін')}</span><strong>{data.comparison.final}<small>/100</small></strong></div>
                  <div className={`comparison-change${(data.comparison.improvement ?? 0) > 0 ? ' is-positive' : (data.comparison.improvement ?? 0) < 0 ? ' is-negative' : ''}`}>
                    <span>{tr('Изменение', 'Өзгеріс')}</span><strong>{data.comparison.improvement !== null && data.comparison.improvement > 0 ? '+' : ''}{data.comparison.improvement ?? 0}</strong><small>{tr('баллов', 'ұпай')}</small>
                  </div>
                </div>
                <div className="comparison-table" role="table" aria-label={tr('Изменение навыков по итогам обучения', 'Оқу нәтижесіндегі дағдылар өзгерісі')}>
                  <div className="comparison-row comparison-header" role="row"><span role="columnheader">{tr('Навык', 'Дағды')}</span><span role="columnheader">{tr('До', 'Дейін')}</span><span role="columnheader">{tr('После', 'Кейін')}</span><span role="columnheader">{tr('Изменение', 'Өзгеріс')}</span></div>
                  {data.comparison.categories.map((category) => <div className="comparison-row" role="row" key={category.label}>
                    <span role="cell">{tr(category.label, kkProgressCategories[category.label] ?? category.label)}</span><strong role="cell">{category.initial === null ? '—' : `${category.initial}%`}</strong><strong role="cell">{category.final === null ? '—' : `${category.final}%`}</strong>
                    <span className={`comparison-delta${(category.improvement ?? 0) > 0 ? ' is-positive' : (category.improvement ?? 0) < 0 ? ' is-negative' : ''}`} role="cell">{category.improvement === null ? '—' : `${category.improvement > 0 ? '+' : ''}${category.improvement}`}</span>
                  </div>)}
                </div>
                <p className="comparison-footnote">{tr('Сравниваются первая входная и последняя итоговая диагностики.', 'Бастапқы диагностика мен соңғы қорытынды диагностика салыстырылады.')}</p>
              </>
            ) : (
              <div className="comparison-prompt">
                <div><h3>{data.comparison.initial === null ? tr('Сначала зафиксируйте начальный уровень', 'Алдымен бастапқы деңгейіңізді анықтаңыз') : tr('Вы уже прошли начальную диагностику', 'Бастапқы диагностикадан өттіңіз')}</h3><p>{data.comparison.initial === null ? tr('Начните с короткой диагностики: она станет точкой отсчёта для измерения прогресса после обучения.', 'Қысқа диагностикадан бастаңыз: ол оқу аяқталғаннан кейінгі прогресті өлшеуге негіз болады.') : tr('Практикуйтесь в сценариях, а затем пройдите итоговую диагностику. Здесь появится сравнение общего балла и каждого навыка.', 'Жағдаяттарды орындап, кейін қорытынды диагностикадан өтіңіз. Мұнда жалпы ұпай мен әр дағдының салыстыруы шығады.')}</p></div>
                <Link className="button" to={data.comparison.initial === null ? '/assessment' : '/scenarios'}>{data.comparison.initial === null ? tr('Начать диагностику', 'Диагностиканы бастау') : tr('Перейти к практике', 'Тәжірибеге өту')}<ArrowRight size={16} /></Link>
              </div>
            )}
          </section>

          <section className="content-card achievement-section">
            <div className="card-title"><div><p className="eyebrow">{tr('ВАШИ РУБЕЖИ', 'СІЗДІҢ БЕЛЕСТЕРІҢІЗ')}</p><h2>{tr('Достижения', 'Жетістіктер')}</h2></div><Award /></div>
            <div className="achievement-grid">{data.achievements.map((achievement) => <article className={`achievement-card${achievement.unlocked ? ' is-unlocked' : ''}`} key={achievement.id}>
              <div className="achievement-icon">{achievement.unlocked ? <ShieldCheck size={21} /> : <LockKeyhole size={19} />}</div>
              <div className="achievement-copy"><div className="achievement-title-row"><h3>{locale === 'kk' ? kkAchievements[achievement.id]?.title ?? achievement.title : achievement.title}</h3><span>{achievement.unlocked ? tr('Получено', 'Алынды') : `${achievement.progress}/${achievement.target}`}</span></div><p>{locale === 'kk' ? kkAchievements[achievement.id]?.description ?? achievement.description : achievement.description}</p>{!achievement.unlocked && <div className="achievement-meter"><span style={{ width: `${Math.min(100, achievement.progress / achievement.target * 100)}%` }} /></div>}</div>
            </article>)}</div>
          </section>

          <section className="content-card next-step-card"><div className="next-step-icon"><Sparkles size={21} /></div><div><p className="eyebrow">{tr('СЛЕДУЮЩИЙ ШАГ', 'КЕЛЕСІ ҚАДАМ')}</p><h2>{data.weakest ? tr(`Укрепите навык: ${categoryLabels[data.weakest]}`, `Дағдыны жетілдіріңіз: ${kkCategoryLabels[data.weakest]}`) : tr('Продолжайте практику', 'Тәжірибені жалғастырыңыз')}</h2><p>{tr('Разбирайте ситуации, чтобы закрепить знания и увидеть, как меняется результат от попытки к попытке.', 'Білімді бекітіп, нәтиженің қалай өзгеретінін көру үшін жағдаяттарды талдаңыз.')}</p></div><Link className="button" to={data.weakest ? `/scenarios?category=${data.weakest}` : '/scenarios'}>{tr('Выбрать сценарий', 'Жағдаятты таңдау')}</Link></section>
        </>
      )}
    </div>
  )
}
