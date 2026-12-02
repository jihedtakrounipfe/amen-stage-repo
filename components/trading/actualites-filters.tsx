"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Search, X } from "lucide-react"

interface ActualitesFiltersProps {
  searchParams: {
    search?: string
  }
}

export function ActualitesFilters({ searchParams }: ActualitesFiltersProps) {
  const router = useRouter()
  const params = useSearchParams()
  const t = useTranslations('common')
  const [search, setSearch] = useState(searchParams.search || "")

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const newParams = new URLSearchParams()
    if (search.trim()) {
      newParams.set('search', search.trim())
      router.push(`/trading/actualites?${newParams.toString()}`)
    } else {
      router.push('/trading/actualites')
    }
  }

  const handleReset = () => {
    setSearch("")
    router.push('/trading/actualites')
  }

  const hasSearch = search.trim().length > 0

  return (
    <Card className="border-2 border-gold/20 bg-trading-bg-card shadow-lg mb-8">
      <CardContent className="p-6">
        <form onSubmit={handleSearch} className="space-y-4">
          {/* Search Bar */}
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-trading-text-light" />
              <Input
                type="text"
                placeholder={t('search') + ' un article...'}
                className="pl-10 pr-4 py-6 text-base bg-trading-bg-card text-trading-text-dark border-2 border-gold/20 focus:border-gold focus:ring-gold/20"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button 
              type="submit" 
              variant="luxury"
              className="px-8 py-6 text-base font-semibold"
            >
              <Search className="h-5 w-5 mr-2" />
              {t('search')}
            </Button>
            {hasSearch && (
              <Button
                type="button"
                variant="luxuryMuted"
                onClick={handleReset}
                className="border-gold text-gold hover:bg-gold/10 px-6 py-6"
              >
                <X className="h-5 w-5" />
              </Button>
            )}
          </div>

          {/* Active Search Display */}
          {hasSearch && (
            <div className="flex items-center gap-2 pt-2 border-t border-gold/10">
              <span className="text-sm text-trading-text-light">{t('search')} active :</span>
              <Badge className="badge-on-media badge-on-media-gold">
                {search}
                <button
                  onClick={handleReset}
                  className="ml-2 hover:text-gold-dark"
                  type="button"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  )
}
