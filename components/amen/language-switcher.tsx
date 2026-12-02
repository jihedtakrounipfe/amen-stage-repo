"use client"

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select'
import { localeNames, localeFlags, type Locale } from '@/i18n/config'

export function LanguageSwitcher() {
  const router = useRouter()
  const [locale, setLocale] = useState<Locale>('fr')

  // Load locale from cookie on mount
  useEffect(() => {
    const savedLocale = document.cookie
      .split('; ')
      .find(row => row.startsWith('NEXT_LOCALE='))
      ?.split('=')[1] as Locale | undefined
    
    if (savedLocale && ['fr', 'en', 'ar'].includes(savedLocale)) {
      setLocale(savedLocale)
    }
  }, [])

  const handleLocaleChange = (newLocale: string) => {
    // Save locale to cookie
    document.cookie = `NEXT_LOCALE=${newLocale}; path=/; max-age=31536000`
    setLocale(newLocale as Locale)
    
    // Reload the page to apply new locale
    router.refresh()
    window.location.reload()
  }

  return (
    <Select value={locale} onValueChange={handleLocaleChange}>
      <SelectTrigger
        aria-label="Choisir la langue"
        className="w-auto min-h-10 min-w-11 px-2 py-1.5 border border-amen-gray-dark bg-amen-bg-card hover:bg-amen-bg-soft transition-colors duration-300 shadow-md rounded-lg focus:ring-2 focus:ring-amen-primary/15"
      >
        <span className="text-sm font-semibold tracking-wide leading-none" aria-hidden>
          {localeFlags[locale]}
        </span>
        <span className="sr-only">{localeNames[locale]}</span>
      </SelectTrigger>
      <SelectContent className="min-w-[200px] bg-amen-bg-card border border-amen-gray-dark shadow-lg rounded-xl overflow-hidden">
        <div className="p-1">
          {(Object.keys(localeNames) as Locale[]).map((loc) => (
            <SelectItem 
              key={loc} 
              value={loc}
              className="cursor-pointer rounded-lg my-1 hover:bg-amen-gray focus:bg-amen-gray data-[state=checked]:bg-amen-primary/10 transition-colors duration-200"
            >
              <div className="flex items-center gap-3 py-2 px-2">
                <span className="text-sm font-semibold tracking-wide leading-none w-8">{localeFlags[loc]}</span>
                <span className="font-semibold text-amen-text-dark">{localeNames[loc]}</span>
                {loc === locale && (
                  <span className="ml-auto text-amen-primary">✓</span>
                )}
              </div>
            </SelectItem>
          ))}
        </div>
      </SelectContent>
    </Select>
  )
}


