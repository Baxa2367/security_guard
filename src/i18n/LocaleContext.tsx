import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Locale = 'ru' | 'kk'
type LocaleContextValue = { locale: Locale; setLocale: (locale: Locale) => void; tr: (ru: string, kk: string) => string }
const LocaleContext = createContext<LocaleContextValue | null>(null)

function readSavedLocale(): Locale {
  try { return localStorage.getItem('cyberguard-locale') === 'kk' ? 'kk' : 'ru' } catch { return 'ru' }
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(readSavedLocale)
  useEffect(() => {
    try { localStorage.setItem('cyberguard-locale', locale) } catch { /* Storage may be disabled; current session still works. */ }
    document.documentElement.lang = locale
  }, [locale])
  const value = useMemo(() => ({ locale, setLocale, tr: (ru: string, kk: string) => locale === 'kk' ? kk : ru }), [locale])
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

export function useLocale() {
  const context = useContext(LocaleContext)
  if (!context) throw new Error('useLocale must be used within LocaleProvider')
  return context
}
