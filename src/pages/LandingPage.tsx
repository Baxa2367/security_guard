import { motion } from 'framer-motion'
import { ArrowRight, BrainCircuit, ChartNoAxesCombined, CheckCircle2, Eye, ShieldCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { t } from '../i18n'
import { useLocale } from '../i18n/LocaleContext'
import { LocaleSwitch } from '../components/LocaleSwitch'

const stages = ['Диагностика', 'Обучение', 'Симуляция', 'Анализ', 'Развитие']
const features = [
  { icon: Eye, title: 'Распознавание угроз', text: 'Учитесь замечать сигналы риска в сообщениях, сайтах и диалогах.' },
  { icon: BrainCircuit, title: 'Разбор решений', text: 'Получайте понятную обратную связь: что сработало и что вы пропустили.' },
  { icon: ChartNoAxesCombined, title: 'Динамика навыков', text: 'Сравнивайте результаты и видьте направления для роста.' },
]

export function LandingPage() {
  const { tr } = useLocale()
  return <div className="landing">
    <header className="landing-nav"><Link className="brand" to="/"><ShieldCheck size={21} />{t.brand}</Link><nav><a href="#how">{tr('Как это работает', 'Қалай жұмыс істейді')}</a><Link to="/login">{tr('Войти', 'Кіру')}</Link><Link className="button button-small" to="/register">{tr('Создать аккаунт', 'Тіркелгі жасау')}</Link><LocaleSwitch /></nav></header>
    <main>
      <section className="hero-section">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <p className="hero-eyebrow"><Sparkles size={15} />{tr(t.landing.eyebrow, 'Цифрлық қауіпсіздік тәжірибесі')}</p>
          <h1>{tr(t.landing.title, 'Қауіпті мәселе болмай тұрып таныңыз.')}</h1><p className="hero-copy">{tr(t.landing.description, 'Шынайы жағдайларға негізделген қауіпсіз симуляциялар арқылы цифрлық қауіпсіздік дағдыларын дамытыңыз.')}</p>
          <div className="hero-actions"><Link className="button" to="/assessment">{tr(t.common.start, 'Диагностиканы бастау')}<ArrowRight size={17} /></Link><a className="button button-quiet" href="#how">{tr(t.common.learn, 'Толығырақ')}</a></div>
          <p className="proof"><CheckCircle2 size={15} />{tr(t.landing.proof, 'Қауіпсіз симуляциялар · Шешімдерді талдау · Прогресті бақылау')}</p>
        </motion.div>
        <motion.div className="hero-panel glass-panel" initial={{ opacity: 0, scale: .97 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: .15, duration: .5 }}>
          <div className="panel-top"><span className="status-dot" />СЕЙЧАС В ФОКУСЕ <span>01 / 05</span></div>
          <div className="shield-orb"><ShieldCheck size={76} strokeWidth={1.2} /></div><p>Ваш путь начинается с диагностики</p>
          <div className="mini-progress"><span /><span /><span /><span /><span /></div>
        </motion.div>
      </section>
      <section className="process-section" id="how"><p className="eyebrow">{tr('МЕТОДИКА', 'ӘДІСТЕМЕ')}</p><h2>{tr(t.landing.processTitle, 'Дағдыларыңыздың өсуін көрсететін оқыту')}</h2><p className="section-copy">{tr(t.landing.processText, 'Алдымен дағдыларды бағалап, кейін оларды шынайы, бірақ қауіпсіз жағдайларда бекітеміз.')}</p><div className="pipeline">{stages.map((stage, i) => { const kk = ['Диагностика', 'Оқыту', 'Жаттығу', 'Талдау', 'Даму']; return <div className="pipeline-step" key={stage}><b>{`0${i + 1}`}</b><span>{tr(stage, kk[i])}</span>{i < stages.length - 1 && <ArrowRight size={16} />}</div> })}</div></section>
      <section className="feature-grid">{features.map(({ icon: Icon, title, text }) => <article className="feature-card glass-panel" key={title}><div className="feature-icon"><Icon size={21} /></div><h3>{title}</h3><p>{text}</p></article>)}</section>
      <section className="landing-cta glass-panel"><div><p className="eyebrow">{tr('ПЕРВЫЙ ШАГ', 'АЛҒАШҚЫ ҚАДАМ')}</p><h2>{tr(t.landing.ctaTitle, 'Өз дағдыларыңызды бағалаудан бастаңыз')}</h2><p>{tr(t.landing.ctaText, 'Диагностика шамамен 10 минут алады және сізге лайық оқу бағытын таңдауға көмектеседі.')}</p></div><Link className="button" to="/assessment">{tr(t.common.start, 'Диагностиканы бастау')}<ArrowRight size={17} /></Link></section>
    </main>
    <footer>© 2026 CyberGuard AI · Образовательная платформа по цифровой безопасности</footer>
  </div>
}
