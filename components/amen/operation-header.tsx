"use client"

import { signOut } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import Link from "next/link"
import { LogOut, ArrowLeft } from "lucide-react"
import { LanguageSwitcher } from "./language-switcher"
import { AmenThemeToggle } from "./theme-toggle"
import { Button } from "@/components/ui/button"
import { AmenLogo } from "./logo"

export function OperationHeader() {
  const router = useRouter()
  const t = useTranslations("amen.operation")

  const handleLogout = async () => {
    await signOut({
      redirect: false,
      callbackUrl: "/amen",
    })
    router.push("/amen")
    router.refresh()
  }

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-amen-bg-card border-b border-amen-gray-dark shadow-lg">
      <nav className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link href="/amen" className="shrink-0" aria-label="Amen Global Assistance">
            <AmenLogo layout="mark" className="[&_img]:h-9" />
          </Link>

          <div className="flex items-center gap-4">
            <Link href="/amen">
              <Button
                variant="ghost"
                size="sm"
                className="text-amen-text-light hover:text-amen-primary"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">{t("backToAmen")}</span>
              </Button>
            </Link>

            <LanguageSwitcher />
            <AmenThemeToggle />

            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              className="text-amen-text-light hover:text-red-600"
            >
              <LogOut className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">{t("logout")}</span>
            </Button>
          </div>
        </div>
      </nav>
    </header>
  )
}
