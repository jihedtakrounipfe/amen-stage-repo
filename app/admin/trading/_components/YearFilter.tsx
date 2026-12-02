"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar } from "lucide-react"

interface YearFilterProps {
  currentYear: number
  availableYears: number[]
}

export function YearFilter({ currentYear, availableYears }: YearFilterProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const selectedYear = searchParams.get("year") ? parseInt(searchParams.get("year")!) : currentYear

  const handleYearChange = (year: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("year", year)
    router.push(`?${params.toString()}`)
  }

  return (
    <div className="flex items-center gap-2">
      <Calendar className="h-4 w-4 text-slate-500 dark:text-slate-400" />
      <Select value={selectedYear.toString()} onValueChange={handleYearChange}>
        <SelectTrigger className="w-[120px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {availableYears.map((year) => (
            <SelectItem key={year} value={year.toString()}>
              {year}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
