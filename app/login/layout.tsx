import type { Metadata } from "next"
import { AuthSessionProvider } from "@/components/auth-session-provider"

export const metadata: Metadata = {
  title: "Connexion admin",
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false },
  },
}

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AuthSessionProvider>{children}</AuthSessionProvider>
}
