"use client"

import { executeTradingStrategy } from "@/app/actions/trading-auto"
import { Play } from "lucide-react"
import { useState } from "react"
import { useRouter } from "next/navigation"

export function ExecuteStrategyButton({ strategyId, isActive }: { strategyId: string; isActive: boolean }) {
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleExecute() {
    setLoading(true)
    try {
      await executeTradingStrategy(strategyId)
      router.refresh()
    } catch (error) {
      console.error("Error executing strategy:", error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <form action={handleExecute}>
      <button
        type="submit"
        disabled={!isActive || loading}
        className="text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F] disabled:opacity-50 disabled:cursor-not-allowed"
        title="Exécuter la stratégie"
      >
        <Play className="h-4 w-4" />
      </button>
    </form>
  )
}


