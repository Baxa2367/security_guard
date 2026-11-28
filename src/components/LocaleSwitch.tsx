import { useLocale } from '../i18n/LocaleContext'

export function LocaleSwitch() {
  const { locale, setLocale } = useLocale()
  return <div className="locale-switch" role="group" aria-label="Язык интерфейса">
    <button type="button" className={locale === 'ru' ? 'is-active' : ''} aria-pressed={locale === 'ru'} onClick={() => setLocale('ru')}>РУ</button>
    <button type="button" className={locale === 'kk' ? 'is-active' : ''} aria-pressed={locale === 'kk'} onClick={() => setLocale('kk')}>ҚАЗ</button>
  </div>
}
