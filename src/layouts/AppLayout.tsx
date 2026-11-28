import { BarChart3, BookOpenCheck, ChevronLeft, CircleUserRound, LayoutDashboard, Menu, ShieldCheck, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useLocale } from '../i18n/LocaleContext'
import { LocaleSwitch } from '../components/LocaleSwitch'


export function AppLayout() {
  const [open, setOpen] = useState(false)
  const { tr } = useLocale()
  const navigation = [
    { to: '/dashboard', label: tr('Обзор', 'Шолу'), icon: LayoutDashboard },
    { to: '/assessment', label: tr('Диагностика', 'Диагностика'), icon: BookOpenCheck },
    { to: '/scenarios', label: tr('Сценарии', 'Жағдаяттар'), icon: ShieldCheck },
    { to: '/progress', label: tr('Прогресс', 'Прогресс'), icon: BarChart3 },
    { to: '/profile', label: tr('Профиль', 'Профиль'), icon: CircleUserRound },
  ]
  return <div className="app-shell">
  <header className="mobile-header">
    <Link className="brand" to="/dashboard">
      <ShieldCheck size={21} />
      CYBERGUARD AI
    </Link>

    <button
      className="icon-button"
      onClick={() => setOpen(!open)}
      aria-label="Открыть навигацию"
    >
      <Menu />
    </button>
    <LocaleSwitch />
  </header>

  <aside className={`sidebar ${open ? 'is-open' : ''}`}>
    <Link className="brand" to="/dashboard">
      <ShieldCheck size={21} />
      CYBERGUARD AI
    </Link>

    <p className="side-caption">{tr('ОБУЧЕНИЕ', 'ОҚЫТУ')}</p>

    <nav aria-label="Основная навигация">
      {navigation.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className="nav-link"
          onClick={() => setOpen(false)}
        >
          <Icon size={18} />
          {label}
        </NavLink>
      ))}
    </nav>

    <div className="sidebar-bottom">
      <LocaleSwitch />
      <div className="sidebar-upgrade">
        <Sparkles size={16} />
        <span>{tr('Безопасность — это навык', 'Қауіпсіздік — бұл дағды')}</span>
      </div>

      <Link className="nav-link" to="/">
        <ChevronLeft size={18} />
        {tr('На главную', 'Басты бетке')}
      </Link>
    </div>
  </aside>

  {open && (
    <button
      className="nav-scrim"
      onClick={() => setOpen(false)}
      aria-label="Закрыть навигацию"
    />
  )}

  <main className="workspace">
    <Outlet />
  </main>
</div>
}
