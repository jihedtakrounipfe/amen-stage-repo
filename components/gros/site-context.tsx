"use client"

import { createContext, useContext } from "react"
import { toGrosPublicPath } from "@/lib/gros-host"

const GrosSiteContext = createContext({ onGrosHost: false })

export function GrosSiteProvider({
  onGrosHost,
  children,
}: {
  onGrosHost: boolean
  children: React.ReactNode
}) {
  return <GrosSiteContext.Provider value={{ onGrosHost }}>{children}</GrosSiteContext.Provider>
}

export function useGrosPath() {
  const { onGrosHost } = useContext(GrosSiteContext)
  return (path: string) => toGrosPublicPath(path, onGrosHost)
}
