import { guardPage } from "@/lib/ops/guard"
import Link from "next/link"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { getOpsSettings } from "@/lib/ops/service"
import { prisma } from "@/lib/prisma"
import { formatUnits } from "@/lib/ops/packaging"

export default async function PrintSortiePage({ params }: { params: Promise<{ id: string }> }) {
  await guardPage("/sortie/x/print")
  const { id } = await params
  const ctx = await getOpsContext()
  if (!ctx.canSell && !ctx.canStock) notFound()
  const host = (await headers()).get("host")
  const back = opsHref("/sortie", isOpsPublicHost(host))

  const [sortie, settings] = await Promise.all([
    prisma.opsSortie.findUnique({
      where: { id },
      include: { lines: { include: { product: true } }, van: true, depot: true },
    }),
    getOpsSettings(),
  ])
  if (!sortie) notFound()
  if (!ctx.canStock && sortie.sellerUserId !== ctx.userId && ctx.role !== "ADMIN") notFound()

  const userIds = [sortie.sellerUserId, sortie.van.sellerUserId].filter((value): value is string => Boolean(value))
  const people = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, name: true, email: true },
  })
  const label = (userId?: string | null) => {
    const person = people.find((row) => row.id === userId)
    return person?.name || person?.email || "—"
  }
  const total = sortie.lines.reduce((sum, line) => sum + line.qtyOut, 0)

  return (
    <article className="mx-auto max-w-3xl bg-white p-8 text-slate-900">
      <p className="ops-chrome mb-6">
        <Link href={back} className="text-sm font-medium text-violet-700">
          Retour aux bons
        </Link>
      </p>
      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Amen Global</p>
          <h1 className="mt-1 text-2xl font-semibold">{settings.legalName || "Amen Global Assistance"}</h1>
          {settings.legalAddress ? <p className="mt-2 text-sm">{settings.legalAddress}</p> : null}
          <p className="text-sm">{settings.legalCity || "Tunis"}</p>
          {settings.taxId ? <p className="mt-2 text-sm">Matricule fiscal : {settings.taxId}</p> : null}
        </div>
        <div className="text-right">
          <p className="text-lg font-semibold">Bon de sortie</p>
          <p className="mt-1 text-2xl font-semibold">{sortie.number}</p>
          <p className="mt-2 text-sm">
            {sortie.createdAt.toLocaleString("fr-TN", { dateStyle: "long", timeStyle: "short" })}
          </p>
        </div>
      </header>

      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-xs uppercase tracking-[0.14em] text-slate-500">Dépôt</p>
          <p className="mt-1 font-semibold">{sortie.depot.name}</p>
        </div>
        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-xs uppercase tracking-[0.14em] text-slate-500">Voiture</p>
          <p className="mt-1 font-semibold">
            {sortie.van.name}
            {sortie.van.plate ? ` · ${sortie.van.plate}` : ""}
          </p>
          <p className="text-sm">Vendeur : {label(sortie.van.sellerUserId)}</p>
          <p className="text-sm">Établi par : {label(sortie.sellerUserId)}</p>
        </div>
      </section>

      <table className="mt-6 w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-slate-500">
            <th className="py-2">Référence</th>
            <th className="py-2">Désignation</th>
            <th className="py-2 text-right">Quantité sortie</th>
          </tr>
        </thead>
        <tbody>
          {sortie.lines.map((line) => (
            <tr key={line.id} className="border-b border-slate-100">
              <td className="py-2">{line.product.sku}</td>
              <td className="py-2">{line.product.name}</td>
              <td className="py-2 text-right font-medium">{formatUnits(line.qtyOut, line.product)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td className="py-3 font-semibold" colSpan={2}>
              Total
            </td>
            <td className="py-3 text-right font-semibold">{total}</td>
          </tr>
        </tfoot>
      </table>

      {sortie.note ? <p className="mt-4 text-sm">Note : {sortie.note}</p> : null}

      <section className="mt-16 grid grid-cols-2 gap-10 text-sm">
        <div>
          <p className="font-semibold">Magasin</p>
          <p className="mt-10 border-t border-slate-300 pt-2 text-slate-500">Signature</p>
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
