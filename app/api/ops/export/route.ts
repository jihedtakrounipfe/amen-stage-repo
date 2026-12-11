import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getOpsContext } from "@/lib/ops/context"
import { monthKey } from "@/lib/ops/service"
import { ledgerCsvRows, payslipCsvRows, toCsv } from "@/lib/ops/exports"
import { isMonthKey } from "@/lib/api-authz-input"

export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: "Non authentifié" }, { status: 401 })
  const ctx = await getOpsContext()
  // Point sensible : un export (fichier clients, ventes) peut partir chez un concurrent.
  if (!ctx.canExport) {
    return NextResponse.json({ error: "Droit « Exporter les données » requis" }, { status: 403 })
  }

  const url = new URL(request.url)
  const kind = url.searchParams.get("kind") || "ledger"
  const month = url.searchParams.get("month") || monthKey()
  if (!isMonthKey(month)) return NextResponse.json({ error: "Mois invalide (AAAA-MM)" }, { status: 400 })
  {
    const { audit } = await import("@/lib/ops/grants")
    await audit(ctx.userId, "EXPORT", kind, { mois: month })
  }

  if (kind === "ledger") {
    const lines = await prisma.opsLedgerLine.findMany({ where: { month }, orderBy: { createdAt: "asc" } })
    const csv = toCsv(ledgerCsvRows(lines))
    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="journal-${month}.csv"`,
      },
    })
  }

  if (kind === "payslips") {
    const slips = await prisma.opsPayslip.findMany({
      where: { month },
      include: { employee: true },
      orderBy: { createdAt: "asc" },
    })
    const csv = toCsv(payslipCsvRows(slips))
    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="paie-${month}.csv"`,
      },
    })
  }

  if (kind === "tva" || kind === "registre-ventes" || kind === "registre-achats") {
    const { loadVatBalance } = await import("@/lib/ops/vat-balance")
    const { countsForVat, vatSign } = await import("@/lib/ops/vat")
    const vat = await loadVatBalance(month)
    const tnd = (millimes: number) => (millimes / 1000).toFixed(3)
    const file = (name: string, rows: Array<Record<string, string | number>>) =>
      new NextResponse(toCsv(rows), {
        headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}-${month}.csv"` },
      })
    if (kind === "tva") {
      return file("tva", [
        ...vat.byRate.map((row) => ({ ligne: `CA taxable ${(row.rateBp / 100).toFixed(2)} %`, base_tnd: tnd(row.baseMillimes), tva_tnd: tnd(row.vatMillimes) })),
        { ligne: "TVA collectée", base_tnd: "", tva_tnd: tnd(vat.collected) },
        { ligne: "TVA déductible achats locaux", base_tnd: "", tva_tnd: tnd(vat.deductibleDetail.purchasesLocal) },
        { ligne: "TVA déductible importations", base_tnd: "", tva_tnd: tnd(vat.deductibleDetail.imports) },
        { ligne: "TVA déductible charges", base_tnd: "", tva_tnd: tnd(vat.deductibleDetail.expenses) },
        { ligne: "Crédit reporté", base_tnd: "", tva_tnd: tnd(vat.creditIn) },
        { ligne: "TVA à payer", base_tnd: "", tva_tnd: tnd(vat.due) },
        { ligne: "Crédit à reporter", base_tnd: "", tva_tnd: tnd(vat.creditOut) },
        { ligne: "Droit de timbre", base_tnd: "", tva_tnd: tnd(vat.timbre) },
      ])
    }
    if (kind === "registre-ventes") {
      return file(
        "registre-ventes",
        vat.salesRegister.map((doc) => ({
          date: doc.createdAt.toISOString().slice(0, 10),
          piece: doc.number,
          type: doc.kind,
          client: doc.customer?.name || "Comptoir",
          matricule_fiscal: doc.customer?.taxId || "",
          ht_tnd: tnd(vatSign(doc.kind) * doc.htMillimes),
          tva_tnd: tnd(vatSign(doc.kind) * doc.vatMillimes),
          timbre_tnd: tnd(doc.timbreMillimes),
          ttc_tnd: tnd(vatSign(doc.kind) * doc.totalMillimes),
          compte_tva: countsForVat(doc) ? "oui" : "non (facture d'un BL déjà compté)",
        })),
      )
    }
    return file("registre-achats", [
      ...vat.purchaseRegister.map((row) => ({
        date: row.createdAt.toISOString().slice(0, 10),
        piece: row.invoiceRef || row.number,
        fournisseur: row.supplier.name,
        matricule_fiscal: row.supplier.taxId || "",
        origine: row.currency === "TND" ? "local" : "import",
        ht_tnd: tnd(row.htMillimes || row.landedMillimes),
        tva_tnd: tnd(row.vatMillimes),
      })),
      ...vat.expenseRegister.map((row) => ({
        date: row.createdAt.toISOString().slice(0, 10),
        piece: row.label,
        fournisseur: row.category,
        matricule_fiscal: "",
        origine: "charge",
        ht_tnd: tnd(row.amountMillimes),
        tva_tnd: tnd(row.vatMillimes),
      })),
    ])
  }

  if (kind === "expenses") {
    const expenses = await prisma.opsExpense.findMany({ where: { month }, orderBy: { createdAt: "asc" } })
    const csv = toCsv(
      expenses.map((row) => ({
        mois: row.month,
        libelle: row.label,
        categorie: row.category,
        activite: row.activity || "SOCIETE",
        montant_tnd: (row.amountMillimes / 1000).toFixed(3),
      })),
    )
    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="frais-${month}.csv"`,
      },
    })
  }

  if (kind === "ras") {
    const { tnMonthRange } = await import("@/lib/ops/live")
    const range = tnMonthRange(month)
    const payments = await prisma.opsSupplierPayment.findMany({
      where: { rasMillimes: { gt: 0 }, paidAt: { gte: range.from, lt: range.to } },
      include: { purchase: { include: { supplier: true } } },
      orderBy: { paidAt: "asc" },
    })
    const tnd = (millimes: number) => (millimes / 1000).toFixed(3)
    const csv = toCsv(
      payments.map((row) => ({
        certificat: row.rasCertificate || "",
        date: row.paidAt.toISOString().slice(0, 10),
        beneficiaire: row.purchase.supplier.name,
        matricule_fiscal: row.purchase.supplier.taxId || "",
        nature: row.purchase.rasCode || "MARCHANDISES",
        base: row.purchase.rasBase,
        taux_pct: (row.purchase.rasBp / 100).toFixed(2),
        piece: row.purchase.invoiceRef || row.purchase.number,
        montant_brut_tnd: tnd(row.amountMillimes + row.rasMillimes),
        retenue_tnd: tnd(row.rasMillimes),
        net_paye_tnd: tnd(row.amountMillimes),
      })),
    )
    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="retenues-${month}.csv"`,
      },
    })
  }

  return NextResponse.json({ error: "Type inconnu" }, { status: 400 })
}
