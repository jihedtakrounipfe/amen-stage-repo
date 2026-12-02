import { guardPage } from "@/lib/ops/guard"
import { notFound } from "next/navigation"
import { getOpsContext } from "@/lib/ops/context"
import { getOpsSettings } from "@/lib/ops/service"
import { prisma } from "@/lib/prisma"
import { formatUnits } from "@/lib/ops/packaging"

const STATUS: Record<string, string> = {
  SENT: "En transit",
  RECEIVED: "Reçu",
  ECART: "Reçu avec écart",
  CLOSED: "Écart réglé",
  REJECTED: "Refusé",
  CANCELLED: "Annulé",
}

/** Bon de transfert imprimable : à signer par l'expéditeur, le transporteur et le réceptionnaire. */
export default async function PrintTransferPage({ params }: { params: Promise<{ id: string }> }) {
  await guardPage("/stock/transferts/x/print")
  const { id } = await params
  const ctx = await getOpsContext()
  if (!ctx.canStock && !ctx.canFinance && ctx.role !== "ADMIN") notFound()
  const [transfer, settings] = await Promise.all([
    prisma.opsTransfer.findUnique({ where: { id }, include: { from: true, to: true, lines: { include: { product: true } } } }),
    getOpsSettings(),
  ])
  if (!transfer) notFound()
  const people = await prisma.user.findMany({
    where: { id: { in: [transfer.createdByUserId, transfer.receivedByUserId].filter((value): value is string => Boolean(value)) } },
    select: { id: true, name: true, email: true },
  })
  const who = (userId: string | null) => {
    const person = people.find((row) => row.id === userId)
    return person?.name || person?.email || "—"
  }
  const when = (date: Date | null) => (date ? date.toLocaleString("fr-TN", { timeZone: "Africa/Tunis", dateStyle: "long", timeStyle: "short" }) : "")
  const notes = [transfer.note, transfer.receiveNote, transfer.settleNote].filter(Boolean)

  return (
    <article className="mx-auto max-w-3xl bg-white p-8 text-slate-900">
      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl font-semibold">{settings.legalName || "Amen Global Assistance"}</h1>
          {settings.legalAddress ? <p className="mt-2 text-sm">{settings.legalAddress}</p> : null}
          {settings.taxId ? <p className="text-sm">Matricule fiscal : {settings.taxId}</p> : null}
        </div>
        <div className="text-right">
          <p className="text-lg font-semibold">Bon de transfert</p>
          <p className="mt-1 text-2xl font-semibold">{transfer.number}</p>
          <p className="mt-2 text-sm">{when(transfer.sentAt)}</p>
          <p className="text-sm font-medium">{STATUS[transfer.status] ?? transfer.status}</p>
        </div>
      </header>
      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4 text-sm">
          <p className="text-xs uppercase tracking-wide text-slate-500">Départ</p>
          <p className="mt-1 font-semibold">{transfer.from.name}</p>
          {transfer.from.address ? <p>{transfer.from.address}</p> : null}
          <p className="mt-2">Envoyé par : {who(transfer.createdByUserId)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 p-4 text-sm">
          <p className="text-xs uppercase tracking-wide text-slate-500">Arrivée</p>
          <p className="mt-1 font-semibold">{transfer.to.name}</p>
          {transfer.to.address ? <p>{transfer.to.address}</p> : null}
          {transfer.receivedAt ? (
            <p className="mt-2">
              Traité par : {who(transfer.receivedByUserId)} · {when(transfer.receivedAt)}
            </p>
          ) : (
            <p className="mt-2">Réception : à compter à l’arrivée</p>
          )}
        </div>
      </section>
      <table className="mt-6 w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-slate-500">
            <th className="py-2">Article</th>
            <th className="py-2">Réf.</th>
            <th className="py-2 text-right">Envoyé</th>
            <th className="py-2 text-right">Reçu</th>
            <th className="py-2 text-right">Écart</th>
          </tr>
        </thead>
        <tbody>
          {transfer.lines.map((line) => {
            const short = line.qtyReceived != null ? line.qtySent - line.qtyReceived : null
            return (
              <tr key={line.id} className="border-b border-slate-100">
                <td className="py-2">{line.product.name}</td>
                <td className="py-2 text-slate-500">{line.product.sku}</td>
                <td className="py-2 text-right tabular-nums">{formatUnits(line.qtySent, line.product)}</td>
                <td className="py-2 text-right tabular-nums">{line.qtyReceived != null ? formatUnits(line.qtyReceived, line.product) : "……"}</td>
                <td className="py-2 text-right tabular-nums">{short ? formatUnits(short, line.product) : short === 0 ? "—" : ""}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {notes.length ? <p className="mt-4 text-sm">Remarques : {notes.join(" · ")}</p> : null}
      <section className="mt-10 grid grid-cols-3 gap-4 text-center text-sm">
        {["Expéditeur", "Transporteur", "Réceptionnaire"].map((role) => (
          <div key={role}>
            <p className="font-medium">{role}</p>
            <div className="mt-2 h-20 rounded-lg border border-dashed border-slate-300" />
          </div>
        ))}
      </section>
      <script dangerouslySetInnerHTML={{ __html: "window.addEventListener('load',()=>setTimeout(()=>window.print(),300))" }} />
    </article>
  )
}
