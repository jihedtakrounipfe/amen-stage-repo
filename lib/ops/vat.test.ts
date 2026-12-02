import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { carryForward, collectedVat, countsForVat, monthsBetween, type VatDoc } from "./vat"

const doc = (over: Partial<VatDoc>): VatDoc => ({
  kind: "TICKET",
  sourceDocumentId: null,
  vatMillimes: 19_000,
  timbreMillimes: 1_000,
  lines: [{ qty: 1, unitHtMillimes: 100_000, vatBp: 1900 }],
  ...over,
})

describe("TVA collectée", () => {
  it("compte le BL à sa date et pas la facture qui en découle (sauf le timbre)", () => {
    const bl = doc({ kind: "DELIVERY", timbreMillimes: 0 })
    const invoice = doc({ kind: "INVOICE", sourceDocumentId: "bl1", timbreMillimes: 1_000 })
    assert.equal(countsForVat(invoice), false)
    const result = collectedVat([bl, invoice])
    assert.equal(result.collected, 19_000)
    assert.equal(result.timbre, 1_000)
  })

  it("déduit les avoirs", () => {
    const result = collectedVat([doc({}), doc({ kind: "AVOIR", vatMillimes: 7_000, timbreMillimes: 0, lines: [{ qty: 1, unitHtMillimes: 100_000, vatBp: 700 }] })])
    assert.equal(result.collected, 12_000)
    const seven = result.byRate.find((row) => row.rateBp === 700)
    assert.equal(seven?.vatMillimes, -7_000)
    assert.equal(seven?.baseMillimes, -100_000)
  })

  it("ventile par taux", () => {
    const result = collectedVat([
      doc({ vatMillimes: 19_000 + 7_000, lines: [{ qty: 1, unitHtMillimes: 100_000, vatBp: 1900 }, { qty: 2, unitHtMillimes: 50_000, vatBp: 700 }] }),
      doc({ vatMillimes: 0, lines: [{ qty: 1, unitHtMillimes: 30_000, vatBp: 0 }] }),
    ])
    assert.deepEqual(
      result.byRate.map((row) => [row.rateBp, row.baseMillimes, row.vatMillimes]),
      [
        [1900, 100_000, 19_000],
        [700, 100_000, 7_000],
        [0, 30_000, 0],
      ],
    )
  })
})

describe("report du crédit de TVA", () => {
  it("reporte le crédit et l'impute le mois suivant", () => {
    const rows = carryForward(
      [
        { month: "2026-09", collected: 10_000, deductible: 25_000 },
        { month: "2026-10", collected: 30_000, deductible: 5_000 },
        { month: "2026-11", collected: 8_000, deductible: 2_000 },
      ],
      1_000,
    )
    assert.deepEqual(rows.map((row) => [row.creditIn, row.due, row.creditOut]), [
      [1_000, 0, 16_000],
      [16_000, 9_000, 0],
      [0, 6_000, 0],
    ])
  })

  it("liste les mois", () => {
    assert.deepEqual(monthsBetween("2025-11", "2026-02"), ["2025-11", "2025-12", "2026-01", "2026-02"])
  })
})
