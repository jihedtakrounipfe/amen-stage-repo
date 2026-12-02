import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { dailyFixedCost, documentMargin, isCopiedPayment, liveNet, tnDayRange, tnMonthKey, tnMonthRange } from "./live"

describe("heure de Tunis", () => {
  it("rattache 23 h 30 UTC au lendemain à Tunis", () => {
    const range = tnDayRange(new Date("2026-11-24T23:30:00Z"))
    assert.equal(range.from.toISOString(), "2026-11-24T23:00:00.000Z")
    assert.equal(range.to.toISOString(), "2026-11-25T23:00:00.000Z")
  })

  it("change de mois à minuit heure de Tunis", () => {
    assert.equal(tnMonthKey(new Date("2026-11-30T23:15:00Z")), "2026-12")
    const range = tnMonthRange("2026-02")
    assert.equal(range.daysInMonth, 28)
    assert.equal(range.from.toISOString(), "2026-01-31T23:00:00.000Z")
  })
})

describe("marges", () => {
  const lines = [{ qty: 10, unitHtMillimes: 1_500, costMillimes: 1_200 }]

  it("calcule la marge brute d'une vente et l'inverse pour un avoir", () => {
    assert.equal(documentMargin({ kind: "TICKET", lines }), 3_000)
    assert.equal(documentMargin({ kind: "AVOIR", lines }), -3_000)
  })

  it("répartit les salaires au prorata des jours écoulés", () => {
    const result = liveNet({
      grossMillimes: 10_000_000,
      payrollMonthMillimes: 3_000_000,
      expensesMillimes: 500_000,
      dayOfMonth: 10,
      daysInMonth: 30,
    })
    assert.equal(result.payrollToDate, 1_000_000)
    assert.equal(result.netMillimes, 8_500_000)
  })

  it("donne la charge fixe par jour", () => {
    assert.equal(dailyFixedCost(3_000_000, 600_000, 30), 120_000)
  })
})

describe("facture depuis BL", () => {
  it("ignore les paiements recopiés à la création de la facture", () => {
    const createdAt = new Date("2026-11-24T10:00:00Z")
    assert.equal(isCopiedPayment({ paidAt: new Date("2026-11-24T10:00:01Z") }, { sourceDocumentId: "bl1", createdAt }), true)
    assert.equal(isCopiedPayment({ paidAt: new Date("2026-11-26T09:00:00Z") }, { sourceDocumentId: "bl1", createdAt }), false)
    assert.equal(isCopiedPayment({ paidAt: createdAt }, { sourceDocumentId: null, createdAt }), false)
  })
})

describe("distance GPS", () => {
  it("mesure environ 1,1 km entre deux points proches de Tunis", async () => {
    const { distanceMeters } = await import("./live")
    const d = distanceMeters({ lat: 36.8065, lng: 10.1815 }, { lat: 36.8165, lng: 10.1815 })
    assert.ok(d > 1_100 && d < 1_120, String(d))
  })
})

describe("périodes", () => {
  it("calcule hier, mois précédent et année à l'heure de Tunis", async () => {
    const { periodRange } = await import("./periods")
    const now = new Date("2026-01-01T00:30:00Z") // 1er janvier 01:30 à Tunis
    assert.equal(periodRange("hier", now).from?.toISOString(), "2025-12-30T23:00:00.000Z")
    assert.equal(periodRange("mois-1", now).from?.toISOString(), "2025-11-30T23:00:00.000Z")
    assert.equal(periodRange("annee-1", now).to.toISOString(), "2025-12-31T23:00:00.000Z")
    assert.equal(periodRange("tout", now).from, null)
  })
})
