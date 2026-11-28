import { ArrowRight, ShieldCheck, Target, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../contexts/AuthContext'
import { getProgress, type ProgressSnapshot } from '../features/progress/progressService'
import { categoryLabels, scoreLevel } from '../utils/scoring'
import { useLocale } from '../i18n/LocaleContext'
import { kkCategoryLabels } from '../i18n/scenarioKk'

const kkScoreLevels: Record<string, string> = { Начинающий: 'Бастапқы', Базовый: 'Негізгі', Развивающийся: 'Дамушы', Сильный: 'Жақсы', Продвинутый: 'Жетілдірілген' }

export function DashboardPage() {
  const { locale, tr } = useLocale()
  const { user, profile } = useAuth()
  const [data, setData] = useState<ProgressSnapshot | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    if (!user) return
    let active = true
    getProgress(user.id)
      .then((progress) => { if (active) { setData(progress); setError('') } })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Не удалось загрузить ваш прогресс.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user, reloadToken])

  const firstName = profile?.full_name?.trim().split(/\s+/)[0] || 'Пользователь'
  const weakestName = data?.weakest ? (locale === 'kk' ? kkCategoryLabels[data.weakest] : categoryLabels[data.weakest]) : null
  const levelName = data?.overall === null || data?.overall === undefined ? '' : scoreLevel(data.overall)
  const retry = () => { setLoading(true); setError(''); setReloadToken((value) => value + 1) }

  return (
    <div className="page">
      <PageHeader eyebrow={tr('ВАША БЕЗОПАСНОСТЬ', 'СІЗДІҢ ҚАУІПСІЗДІГІҢІЗ')} title={tr(`Здравствуйте, ${firstName}`, `Сәлеметсіз бе, ${firstName}`)} description={tr('Показатели рассчитываются только по вашим завершённым диагностикам и учебным сценариям.', 'Көрсеткіштер тек аяқталған диагностикаларыңыз бен оқу жағдаяттарыңыз бойынша есептеледі.')} action={!loading && !error ? <Link className="button" to={data?.overall === null ? '/assessment' : '/scenarios'}>{data?.overall === null ? tr('Начать диагностику', 'Диагностиканы бастау') : tr('Продолжить обучение', 'Оқуды жалғастыру')}<ArrowRight size={17} /></Link> : undefined} />

      {loading ? (
        <section className="content-card workspace-notice"><span className="loading-orb" /><p>{tr('Загружаем ваш прогресс…', 'Прогресіңіз жүктелуде…')}</p></section>
      ) : error ? (
        <section className="content-card workspace-notice"><ShieldCheck size={36} /><h2>{tr('Не удалось загрузить данные', 'Деректер жүктелмеді')}</h2><p>{error}</p><button className="button" type="button" onClick={retry}>{tr('Повторить загрузку', 'Қайталап жүктеу')}</button></section>
      ) : data?.overall === null ? (
        <section className="content-card workspace-notice"><ShieldCheck size={36} /><h2>{data.completed > 0 ? tr('Вы уже начали практику', 'Сіз тәжірибені бастап кеттіңіз') : tr('Пока нет персонального результата', 'Әзірге жеке нәтиже жоқ')}</h2><p>{data.completed > 0 ? tr(`Вы завершили ${data.completed} сценариев. Пройдите диагностику, чтобы получить исходный уровень навыков и персональные рекомендации.`, `${data.completed} жағдаятты аяқтадыңыз. Бастапқы дағдылар деңгейі мен жеке ұсыныстарды алу үшін диагностикадан өтіңіз.`) : tr('Пройдите начальную диагностику, чтобы получить объективную точку отсчёта и рекомендации.', 'Бастапқы деңгей мен ұсыныстарды алу үшін бастапқы диагностикадан өтіңіз.')}</p><Link className="button" to="/assessment">{tr('Пройти диагностику', 'Диагностикадан өту')}</Link>{data.completed > 0 && <Link className="text-link" to="/scenarios">{tr('Вернуться к сценариям', 'Жағдаяттарға оралу')}</Link>}</section>
      ) : data ? (
        <>
          <section className="metrics-grid">
            <article className="metric-card"><p>CYBER SECURITY SCORE</p><strong>{data.overall}<small>/100</small></strong><span>{tr(levelName, kkScoreLevels[levelName] ?? levelName)}</span></article>
            <article className="metric-card"><p>{tr('ЗАВЕРШЕНО СЦЕНАРИЕВ', 'АЯҚТАЛҒАН ЖАҒДАЯТТАР')}</p><strong>{data.completed}</strong><span>{tr('практических попыток', 'жаттығу әрекеті')}</span></article>
            <article className="metric-card"><p>{tr('СРЕДНИЙ БАЛЛ ПРАКТИКИ', 'ОРТАША ЖАТТЫҒУ ҰПАЙЫ')}</p><strong>{data.averageScenario ?? '—'}{data.averageScenario !== null && <small>%</small>}</strong><span>{tr('по сценариям', 'жағдаяттар бойынша')}</span></article>
          </section>

          <section className="two-column">
            <article className="content-card emphasis-card"><Target /><p className="eyebrow">{tr('ТОЧКА РОСТА', 'ДАМУ БАҒЫТЫ')}</p><h2>{weakestName ?? tr('Продолжайте развивать навыки', 'Дағдыларыңызды дамытуды жалғастырыңыз')}</h2><p>{tr('Подобрали направление по вашим результатам. Следующий сценарий поможет закрепить его на практике.', 'Нәтижелеріңізге сай тақырып таңдалды. Келесі жағдаят оны тәжірибеде бекітуге көмектеседі.')}</p><Link className="text-link" to={data.weakest ? `/scenarios?category=${data.weakest}` : '/scenarios'}>{tr('Начать тренировку', 'Жаттығуды бастау')} <ArrowRight size={15} /></Link></article>
            <article className="content-card"><div className="card-title"><div><p className="eyebrow">{tr('ДОСТИЖЕНИЯ', 'ЖЕТІСТІКТЕР')}</p><h2>{tr(`${data.achievements.filter((item) => item.unlocked).length} из ${data.achievements.length} получено`, `${data.achievements.filter((item) => item.unlocked).length} / ${data.achievements.length} алынды`)}</h2></div><Trophy className="muted-icon" /></div><p>{tr('Ваши учебные рубежи: первая завершённая ситуация, регулярная практика и высокий результат диагностики.', 'Оқу белестері: алғашқы аяқталған жағдаят, тұрақты тәжірибе және диагностиканың жоғары нәтижесі.')}</p><Link className="text-link" to="/progress">{tr('Посмотреть достижения', 'Жетістіктерді көру')} <ArrowRight size={15} /></Link></article>
          </section>
        </>
      ) : null}
    </div>
  )
}
