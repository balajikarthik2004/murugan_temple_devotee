import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import tamil from './tamil.json'
import { currentEvent, EVENTS } from './festival'

type Language = 'en' | 'ta'
const messages: Record<string, string> = tamil
const LanguageContext = createContext({
  language: 'en' as Language,
  toggleLanguage: () => {},
  t: (text: string) => text,
})

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    try { return localStorage.getItem('devotee.language') === 'ta' ? 'ta' : 'en' }
    catch { return 'en' }
  })
  useEffect(() => {
    document.documentElement.lang = language
    const event = EVENTS[currentEvent()]
    document.title = language === 'ta' ? event.documentTitleTa : event.documentTitle
    try { localStorage.setItem('devotee.language', language) } catch { /* Storage is optional. */ }
  }, [language])
  const t = (text: string) => language === 'ta' ? messages[text] ?? text : text
  return <LanguageContext.Provider value={{ language, t, toggleLanguage: () => setLanguage(value => value === 'en' ? 'ta' : 'en') }}>
    {children}
  </LanguageContext.Provider>
}

export const useLanguage = () => useContext(LanguageContext)
