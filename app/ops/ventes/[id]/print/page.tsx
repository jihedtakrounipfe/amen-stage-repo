import { guardPage } from "@/lib/ops/guard"
import { prisma } from "@/lib/prisma"
import { getOpsContext } from "@/lib/ops/context"
import { getOpsSettings } from "@/lib/ops/service"
import { formatTnd } from "@/lib/ops/money"
import { documentKind, activityTitle, paymentMethod } from "@/lib/ops/labels"
import { notFound } from "next/navigation"
import { loadWithholdingRules, findRule } from "@/lib/ops/withholding-store"
import { formatRateBp, saleWithholding } from "@/lib/ops/withholding"
import { ticketForDocument } from "@/lib/ops/ticket-data"
import { ticketLines } from "@/lib/ops/ticket"

export default async function PrintSalePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ format?: string; vue?: string }>
}) {
  await guardPage("/ventes/x/print")
  const { id } = await params
  const { format, vue } = await searchParams
  // « Afficher » : la pièce s'ouvre sans lancer l'impression.
  const autoPrint = vue !== "1"
  const ctx = await getOpsContext()
  const [doc, settings] = await Promise.all([
    prisma.opsDocument.findUnique({
      where: { id },
      include: { lines: true, customer: true, payments: true },
    }),
    getOpsSettings(),
  ])
  if (!doc) notFound()
  if (!ctx.seeAllClients && !ctx.canFinance && doc.sellerUserId !== ctx.userId) notFound()

  // Format ticket demandé explicitement (vendeur) : facture et BL aussi.
  const thermal = format === "thermal" || (format !== "a4" && doc.kind !== "INVOICE" && doc.kind !== "SERVICE")
  // Client qui applique la retenue à la source : la facture affiche la retenue prévue et le net à payer.
  const saleRule = doc.kind === "INVOICE" ? findRule(await loadWithholdingRules(), "VENTE", "VENTE") : undefined
  const withheld = saleWithholding(saleRule, doc)
  const vatByRate = new Map<number, { base: number; vat: number }>()
  for (const line of doc.lines) {
    const base = line.qty * line.unitHtMillimes
    const vat = Math.round((base * line.vatBp) / 10_000)
    const row = vatByRate.get(line.vatBp) ?? { base: 0, vat: 0 }
    row.base += base
    row.vat += vat
    vatByRate.set(line.vatBp, row)
  }

  const company = {
    name: settings.legalName || "Amen Global Assistance",
    address: settings.legalAddress || "",
    city: settings.legalCity || "Tunis",
    taxId: settings.taxId || "",
    phone: settings.phone || "",
    email: settings.email || "",
    rc: settings.rcNumber || "",
    capital: settings.capitalTnd || "",
    iban: settings.bankIban || "",
  }

  if (thermal) {
    const ticket = await ticketForDocument(doc.id, ctx)
    const lines = ticket ? ticketLines(ticket, 48) : []
    return (
      <article className="mx-auto max-w-[80mm] bg-white p-2 font-mono text-[11px] leading-[1.35] text-black">
        {lines.map((line, index) => (
          <p
            key={index}
            className={`whitespace-pre ${line.align === "center" ? "text-center" : ""} ${line.bold ? "font-bold" : ""} ${line.big ? "text-[14px]" : ""}`}
          >
            {line.text || " "}
          </p>
        ))}
        {autoPrint ? <script dangerouslySetInnerHTML={{ __html: "window.addEventListener('load',()=>setTimeout(()=>window.print(),250))" }} /> : null}
      </article>
    )
  }


  return (
    <article className="mx-auto max-w-3xl bg-white p-8 text-[#0f172a]">
      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-[#e2e8f0] pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#64748b]">République Tunisienne</p>
          <h1 className="mt-1 text-2xl font-semibold">{company.name}</h1>
          {company.address ? <p className="mt-2 text-sm">{company.address}</p> : null}
          <p className="text-sm">{company.city}</p>
          {company.taxId ? <p className="mt-2 text-sm font-medium">Matricule fiscal : {company.taxId}</p> : (
            <p className="mt-2 text-sm text-amber-800">Matricule fiscal à renseigner dans Compta → Identité</p>
          )}
          {company.rc ? <p className="text-sm">RC : {company.rc}</p> : null}
          {company.capital ? <p className="text-sm">Capital : {company.capital} TND</p> : null}
          {company.phone ? <p className="text-sm">Tél. {company.phone}</p> : null}
          {company.email ? <p className="text-sm">{company.email}</p> : null}
        </div>
        <div className="text-right">
          <p className="text-lg font-semibold">{documentKind(doc.kind)}</p>
          <p className="mt-1 text-2xl font-semibold">{doc.number}</p>
          <p className="mt-2 text-sm">Date : {doc.createdAt.toLocaleDateString("fr-TN")}</p>
          <p className="text-sm">Activité : {activityTitle(doc.activity)}</p>
        </div>
      </header>

      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[#e2e8f0] p-4">
          <p className="text-xs uppercase tracking-[0.14em] text-[#64748b]">Client</p>
          <p className="mt-1 font-semibold">{doc.customer?.name || "Client comptoir"}</p>
          {doc.customer?.taxId ? <p className="text-sm">MF {doc.customer.taxId}</p> : null}
          {doc.customer?.address ? <p className="text-sm">{doc.customer.address}</p> : null}
          {doc.customer?.city ? <p className="text-sm">{doc.customer.city}</p> : null}
          {doc.customer?.phone ? <p className="text-sm">{doc.customer.phone}</p> : null}
        </div>
        <div className="rounded-xl border border-[#e2e8f0] p-4 text-sm">
          <p>HT : {formatTnd(doc.htMillimes)}</p>
          <p>TVA : {formatTnd(doc.vatMillimes)}</p>
          <p>Timbre fiscal : {formatTnd(doc.timbreMillimes)}</p>
          <p className="mt-2 text-base font-semibold">Total TTC : {formatTnd(doc.totalMillimes)}</p>
          {withheld > 0 ? (
            <>
              <p>
                Retenue à la source ({formatRateBp(doc.withholdingBp || saleRule?.rateBp || 0)}) : {formatTnd(withheld)}
              </p>
              <p className="font-semibold">Net à payer : {formatTnd(doc.totalMillimes - withheld)}</p>
            </>
          ) : null}
          <p>Payé : {formatTnd(doc.paidMillimes)}</p>
          {/* Reste à payer par le client : la retenue pas encore enregistrée n'est pas à encaisser. */}
          <p>
            Reste à payer :{" "}
            {formatTnd(
              Math.max(
                0,
                doc.totalMillimes -
                  doc.paidMillimes -
                  Math.max(0, withheld - doc.payments.filter((payment) => payment.method === "WITHHOLDING").reduce((sum, payment) => sum + payment.amountMillimes, 0)),
              ),
            )}
          </p>
        </div>
      </section>

      <table className="mt-6 w-full text-sm">
        <thead>
          <tr className="border-b border-[#e2e8f0] text-left text-[#64748b]">
            <th className="py-2">Désignation</th>
            <th className="py-2">Qté</th>
            <th className="py-2">P.U. HT</th>
            <th className="py-2">TVA</th>
            <th className="py-2 text-right">Total HT</th>
          </tr>
        </thead>
        <tbody>
          {doc.lines.map((line) => (
            <tr key={line.id} className="border-b border-[#f1f5f9]">
              <td className="py-2">{line.label}</td>
              <td className="py-2">{line.qty}</td>
              <td className="py-2">{formatTnd(line.unitHtMillimes)}</td>
              <td className="py-2">{(line.vatBp / 100).toFixed(0)} %</td>
              <td className="py-2 text-right">{formatTnd(line.qty * line.unitHtMillimes)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-sm font-semibold">Ventilation TVA</p>
          <ul className="mt-2 space-y-1 text-sm">
            {[...vatByRate.entries()].map(([bp, row]) => (
              <li key={bp} className="flex justify-between gap-4">
                <span>TVA {(bp / 100).toFixed(0)} % sur {formatTnd(row.base)}</span>
                <span>{formatTnd(row.vat)}</span>
              </li>
            ))}
          </ul>
          {doc.payments.length ? (
            <div className="mt-4">
              <p className="text-sm font-semibold">Règlements</p>
              <ul className="mt-1 text-sm">
                {doc.payments.map((payment) => (
                  <li key={payment.id}>
                    {paymentMethod(payment.method)} · {formatTnd(payment.amountMillimes)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
        <div className="rounded-xl bg-[#f8fafc] p-4 text-sm leading-6">
          <p className="font-semibold">Mentions</p>
          <p className="mt-2">Document commercial Amen Global Assistance — activité Tunisie.</p>
          <p>Timbre fiscal appliqué hors bon de livraison.</p>
          <p>El Fatoora : mode {settings.elfatooraMode}. Transmission électronique à activer avec le certificat.</p>
          {company.iban ? <p className="mt-2">IBAN : {company.iban}</p> : null}
          {doc.note ? <p className="mt-2">Note : {doc.note}</p> : null}
        </div>
      </section>

      <footer className="ops-chrome mt-10 flex justify-between text-xs text-[#64748b]">
        <p>Exemplaire client</p>
        <p>Impression A4</p>
      </footer>
      {autoPrint ? <script dangerouslySetInnerHTML={{ __html: "window.addEventListener('load',()=>setTimeout(()=>window.print(),300))" }} /> : null}
    </article>
  )
}
