"use client"

import { createContext, useContext } from "react"
import { toCarsPublicPath } from "@/lib/cars-host"

const CarsSiteContext = createContext({ onCarsHost: false })

export function CarsSiteProvider({
  onCarsHost,
  children,
}: {
  onCarsHost: boolean
  children: React.ReactNode
}) {
  return <CarsSiteContext.Provider value={{ onCarsHost }}>{children}</CarsSiteContext.Provider>
}

export function useCarsPath() {
  const { onCarsHost } = useContext(CarsSiteContext)
  return (path: string) => toCarsPublicPath(path, onCarsHost)
}
