import type { Metadata, Viewport } from "next"
import { OpsShell } from "./_components/shell"
import { getOpsContext } from "@/lib/ops/context"
import { hasOpsAccess } from "@/lib/ops/permissions"
import { OfflineBridge } from "./_components/offline-bridge"

export const dynamic = "force-dynamic"

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
}

export const metadata: Metadata = {
  title: "Amen ERP — Opérations",
  description: "Vente, tournée et caisse des vendeurs ambulants",
  applicationName: "Amen Terrain",
  manifest: "/terrain.webmanifest",
  appleWebApp: { capable: true, title: "Amen Terrain", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/terrain-icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/terrain-icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/terrain-apple-touch-icon.png", sizes: "180x180" }],
  },
  robots: { index: false, follow: false },
}

export default async function OpsLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getOpsContext()
  if (!hasOpsAccess(ctx.keys, ctx.role, ctx.denied)) {
    return (
      <div className="mx-auto max-w-lg p-8 text-sm leading-6">
        Votre compte n&apos;a pas encore l&apos;accès à l&apos;application. Un administrateur peut vous attribuer un profil dans les droits.
      </div>
    )
  }
  return (
    <OpsShell ctx={ctx}>
      <OfflineBridge />
      {children}
    </OpsShell>
  )
}
