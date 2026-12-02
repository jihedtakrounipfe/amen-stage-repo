import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { nextVisit, parseAiAlerts, ruleAlerts } from "./customer-alerts"

const now = new Date("2026-11-24T10:00:00Z")

describe("alertes règles", () => {
  it("signale retard de paiement, plafond dépassé et visite en retard", () => {
    const alerts = ruleAlerts({
      dueMillimes: 1_200_000,
      lateMillimes: 400_000,
      oldestLateDays: 12,
      creditLimitMillimes: 1_000_000,
      lastVisitAt: new Date("2026-11-10T10:00:00Z"),
      visitEveryDays: 7,
      monthSales: 2,
      now,
    })
    assert.deepEqual(alerts.map((a) => a.code), ["CREDIT_RETARD", "PLAFOND_DEPASSE", "VISITE_RETARD"])
  })

  it("ne dit rien pour un client à jour", () => {
    const alerts = ruleAlerts({
      dueMillimes: 0,
      lateMillimes: 0,
      oldestLateDays: null,
      creditLimitMillimes: 0,
      lastVisitAt: new Date("2026-11-22T10:00:00Z"),
      visitEveryDays: 7,
      monthSales: 1,
      now,
    })
    assert.equal(alerts.length, 0)
  })
})

describe("alertes IA", () => {
  it("garde seulement les alertes bien formées", () => {
    const alerts = parseAiAlerts([{ level: "danger", code: "CHURN", message: "Risque de perte" }, { level: "x" }, "bad", { message: "Tendance en baisse" }])
    assert.equal(alerts.length, 2)
    assert.equal(alerts[1].level, "info")
  })
})

describe("prochaine visite", () => {
  it("préfère la date proposée par l'IA", () => {
    const at = new Date("2026-11-27T08:00:00Z")
    assert.equal(nextVisit({ aiNextVisitAt: at, lastVisitAt: null, visitEveryDays: 7, now }).source, "ia")
  })

  it("sinon dernière visite + rythme, jamais dans le passé", () => {
    const late = nextVisit({ aiNextVisitAt: null, lastVisitAt: new Date("2026-11-01T10:00:00Z"), visitEveryDays: 7, now })
    assert.equal(late.at.toISOString(), now.toISOString())
    const soon = nextVisit({ aiNextVisitAt: null, lastVisitAt: new Date("2026-11-22T10:00:00Z"), visitEveryDays: 7, now })
    assert.equal(soon.at.toISOString(), "2026-11-29T10:00:00.000Z")
  })
})
