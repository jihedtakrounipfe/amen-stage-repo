import { guardPage } from "@/lib/ops/guard"
import Link from "next/link"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { getOpsSettings } from "@/lib/ops/service"
import { formatTnd } from "@/lib/ops/money"
import { lineVatMillimes } from "@/lib/ops/tax"
import { prisma } from "@/lib/prisma"
import { formatUnits, valueOf } from "@/lib/ops/packaging"

/** Quantité en pièces ; prix de vente par carton (`unitsPerCarton` pièces). */
type StartLine = { productId: string; sku: string; name: string; qty: number; sellMillimes: number; vatBp: number; unitsPerCarton?: number }

/**
 * Bon de stock initial de la tournée : la marchandise dans la voiture au départ,
 * avec ses prix de vente. Imprimé chaque matin et gardé à bord pour les contrôles.
 */
export default async function TourStartSheetPage({ params }: { params: Promise<{ id: string }> }) {
  await guardPage("/tournees/x/depart")
  const { id } = await params
  const ctx = await getOpsContext()
  const host = (await headers()).get("host")
  const back = opsHref("/tournees", isOpsPublicHost(host))
  const [tour, settings] = await Promise.all([
    prisma.opsTour.findUnique({ where: { id }, include: { location: true, sorties: { select: { number: true, createdAt: true } } } }),
    getOpsSettings(),
  ])
  if (!tour) notFound()
  const allowed = tour.sellerUserId === ctx.userId || ctx.seeAllStock || ctx.canObjectives || ctx.role === "ADMIN"
  if (!allowed) notFound()

  const snapshot = (tour.startStock ?? null) as { at?: string; lines?: StartLine[] } | null
  const lines = snapshot?.lines ?? []
  const seller = await prisma.user.findUnique({ where: { id: tour.sellerUserId }, select: { name: true, email: true } })
  const at = snapshot?.at ? new Date(snapshot.at) : tour.startedAt ?? tour.date
  const when = at.toLocaleString("fr-FR", { timeZone: "Africa/Tunis", dateStyle: "long", timeStyle: "short" })
  const ttc = (line: StartLine) => line.sellMillimes + lineVatMillimes(line.sellMillimes, line.vatBp)
  const units = lines.reduce((sum, line) => sum + line.qty, 0)
  const value = lines.reduce((sum, line) => sum + valueOf(line.qty, ttc(line), line), 0)

  return (
    <article className="mx-auto max-w-3xl bg-white p-8 text-slate-900">
      <p className="ops-chrome mb-6">
        <Link href={back} className="text-sm font-medium text-violet-700">
          Retour aux tournées
        </Link>
      </p>
      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-semibold">{settings.legalName || "Amen Global Assistance"}</h1>
          {settings.taxId ? <p className="text-sm">Matricule fiscal : {settings.taxId}</p> : null}
          {settings.legalAddress ? <p className="text-sm">{settings.legalAddress}</p> : null}
          <p className="text-sm">{settings.legalCity || ""}</p>
          {settings.phone ? <p className="text-sm">Tél. {settings.phone}</p> : null}
        </div>
        <div className="text-right">
          <p className="text-lg font-semibold">Bon de stock — départ de tournée</p>
          <p className="mt-1 text-sm">{when}</p>
          <p className="text-sm">Réf. {tour.id.slice(-8).toUpperCase()}</p>
        </div>
      </header>

      <section className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 p-3">
          <p className="text-xs uppercase tracking-[0.14em] text-slate-500">Vendeur</p>
          <p className="mt-1 font-semibold">{seller?.name || seller?.email || "—"}</p>
        </div>
        <div className="rounded-xl border border-slate-200 p-3">
          <p className="text-xs uppercase tracking-[0.14em] text-slate-500">Véhicule</p>
          <p className="mt-1 font-semibold">
            {tour.location.name}
            {tour.location.plate ? ` · ${tour.location.plate}` : ""}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 p-3">
          <p className="text-xs uppercase tracking-[0.14em] text-slate-500">Compteur au départ</p>
          <p className="mt-1 font-semibold">{tour.startKm != null ? `${tour.startKm.toLocaleString("fr-FR")} km` : "—"}</p>
        </div>
      </section>
      {tour.sorties.length ? (
        <p className="mt-3 text-xs text-slate-500">Bons de sortie du dépôt : {tour.sorties.map((row) => row.number).join(", ")}</p>
      ) : null}

      <table className="mt-5 w-full text-sm">
        <thead>
          <tr className="border-b border-slate-300 text-left text-slate-500">
            <th className="py-2">Réf.</th>
            <th className="py-2">Désignation</th>
            <th className="py-2 text-right">Quantité</th>
            <th className="py-2 text-right">Prix TTC (carton)</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.productId} className="border-b border-slate-100">
              <td className="py-1.5">{line.sku}</td>
              <td className="py-1.5">{line.name}</td>
              <td className="py-1.5 text-right font-medium tabular-nums">{formatUnits(line.qty, line)}</td>
              <td className="py-1.5 text-right tabular-nums">{formatTnd(ttc(line))}</td>
            </tr>
          ))}
          {!lines.length ? (
            <tr>
              <td colSpan={4} className="py-6 text-center text-slate-500">
                Voiture vide au départ.
              </td>
            </tr>
          ) : null}
        </tbody>
        <tfoot>
          <tr>
            <td className="py-3 font-semibold" colSpan={2}>
              Total : {lines.length} article(s)
            </td>
            <td className="py-3 text-right font-semibold tabular-nums">{units}</td>
            <td className="py-3 text-right font-semibold tabular-nums">{formatTnd(value)}</td>
          </tr>
        </tfoot>
      </table>

      <p className="mt-4 text-xs leading-5 text-slate-500">
        Marchandise appartenant à {settings.legalName || "la société"}, transportée pour la vente en tournée. Les ventes de la journée sont
        justifiées par les tickets, BL et factures émis.
      </p>

      <section className="mt-12 grid grid-cols-2 gap-10 text-sm">
        <div>
          <p className="font-semibold">Magasin</p>
          <p className="mt-10 border-t border-slate-300 pt-2 text-slate-500">Signature et cachet</p>
        </div>
        <div>
          <p className="font-semibold">Vendeur</p>
          <p className="mt-10 border-t border-slate-300 pt-2 text-slate-500">Signature</p>
        </div>
      </section>
      <script dangerouslySetInnerHTML={{ __html: "window.addEventListener('load',()=>setTimeout(()=>window.print(),300))" }} />
    </article>
  )
}
