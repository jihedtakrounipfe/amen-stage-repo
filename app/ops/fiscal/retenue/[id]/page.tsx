import { guardPage } from "@/lib/ops/guard"
import Link from "next/link"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { getOpsSettings } from "@/lib/ops/service"
import { formatTnd } from "@/lib/ops/money"
import { loadWithholdingRules } from "@/lib/ops/withholding-store"
import { prisma } from "@/lib/prisma"

/** Certificat de retenue à la source remis au fournisseur, à imprimer ou enregistrer en PDF. */
export default async function WithholdingCertificatePage({ params }: { params: Promise<{ id: string }> }) {
  await guardPage("/fiscal/retenue/x")
  const { id } = await params
  const ctx = await getOpsContext()
  if (!ctx.canPurchases && !ctx.canFinance) notFound()
  const host = (await headers()).get("host")
  const back = `${opsHref("/fiscal", isOpsPublicHost(host))}?vue=retenues`

  const [payment, settings, rules] = await Promise.all([
    prisma.opsSupplierPayment.findUnique({ where: { id }, include: { purchase: { include: { supplier: true } } } }),
    getOpsSettings(),
    loadWithholdingRules(),
  ])
  if (!payment || payment.rasMillimes <= 0) notFound()
  const purchase = payment.purchase
  const supplier = purchase.supplier
  const rule = rules.find((row) => row.code === purchase.rasCode)
  const gross = payment.amountMillimes + payment.rasMillimes
  const date = payment.paidAt.toLocaleDateString("fr-FR", { timeZone: "Africa/Tunis", day: "2-digit", month: "long", year: "numeric" })

  return (
    <article className="mx-auto max-w-3xl bg-white p-8 text-slate-900">
      <p className="ops-chrome mb-6">
        <Link href={back} className="text-sm font-medium text-violet-700">
          Retour aux retenues
        </Link>
      </p>
      <header className="border-b border-slate-200 pb-5 text-center">
        <p className="text-xs uppercase tracking-[0.2em] text-slate-500">République tunisienne</p>
        <h1 className="mt-2 text-xl font-semibold">Certificat de retenue d’impôt à la source</h1>
        <p className="mt-1 text-sm text-slate-600">N° {payment.rasCertificate || payment.id.slice(-8).toUpperCase()} · {date}</p>
      </header>

      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4 text-sm">
          <p className="text-xs uppercase tracking-[0.14em] text-slate-500">Payeur (qui retient)</p>
          <p className="mt-1 font-semibold">{settings.legalName || "Amen Global Assistance"}</p>
          {settings.taxId ? <p>Matricule fiscal : {settings.taxId}</p> : null}
          {settings.legalAddress ? <p>{settings.legalAddress}</p> : null}
          <p>{settings.legalCity || ""}</p>
        </div>
        <div className="rounded-xl border border-slate-200 p-4 text-sm">
          <p className="text-xs uppercase tracking-[0.14em] text-slate-500">Bénéficiaire</p>
          <p className="mt-1 font-semibold">{supplier.name}</p>
          {supplier.taxId ? <p>Matricule fiscal : {supplier.taxId}</p> : <p className="text-rose-600">Matricule fiscal à compléter</p>}
          {supplier.address ? <p>{supplier.address}</p> : null}
          <p>{[supplier.delegation, supplier.governorate || supplier.city].filter(Boolean).join(", ")}</p>
        </div>
      </section>

      <table className="mt-6 w-full text-sm">
        <tbody className="divide-y divide-slate-100">
          <tr>
            <td className="py-2 text-slate-500">Nature</td>
            <td className="py-2 text-right font-medium">{rule?.label || purchase.rasCode || "Achats"}</td>
          </tr>
          <tr>
            <td className="py-2 text-slate-500">Pièce</td>
            <td className="py-2 text-right font-medium">
              {purchase.invoiceRef ? `Facture ${purchase.invoiceRef}` : purchase.number}
              {purchase.invoiceRef ? <span className="text-slate-400"> · {purchase.number}</span> : null}
            </td>
          </tr>
          <tr>
            <td className="py-2 text-slate-500">Montant brut réglé</td>
            <td className="py-2 text-right tabular-nums">{formatTnd(gross)}</td>
          </tr>
          <tr>
            <td className="py-2 text-slate-500">
              Taux ({purchase.rasBase === "HT" ? "sur le HT" : "sur le TTC"})
            </td>
            <td className="py-2 text-right tabular-nums">{(purchase.rasBp / 100).toLocaleString("fr-FR")} %</td>
          </tr>
          <tr>
            <td className="py-2 font-semibold">Montant retenu</td>
            <td className="py-2 text-right text-lg font-bold tabular-nums">{formatTnd(payment.rasMillimes)}</td>
          </tr>
          <tr>
            <td className="py-2 text-slate-500">Net payé</td>
            <td className="py-2 text-right tabular-nums">
              {formatTnd(payment.amountMillimes)}
              {payment.reference ? <span className="text-slate-400"> · {payment.reference}</span> : null}
            </td>
          </tr>
        </tbody>
      </table>

      <p className="mt-6 text-xs leading-5 text-slate-500">
        Retenue opérée conformément au Code de l’impôt sur le revenu des personnes physiques et de l’impôt sur les sociétés.
        Elle est imputable sur l’impôt dû par le bénéficiaire.
      </p>

      <section className="mt-14 grid grid-cols-2 gap-10 text-sm">
        <div>
          <p className="font-semibold">Cachet et signature du payeur</p>
          <p className="mt-12 border-t border-slate-300 pt-2 text-slate-500">Date : {date}</p>
        </div>
        <div />
      </section>
      <script dangerouslySetInnerHTML={{ __html: "window.addEventListener('load',()=>setTimeout(()=>window.print(),300))" }} />
    </article>
  )
}
