import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { projectCash, weekKey } from "./watch"

describe("veille", () => {
  it("range une date dans la semaine qui commence le lundi", () => {
    assert.equal(weekKey(new Date("2026-11-26T12:00:00")), "2026-11-23")
    assert.equal(weekKey(new Date("2026-11-29T12:00:00")), "2026-11-23")
    assert.equal(weekKey(new Date("2026-11-30T12:00:00")), "2026-11-30")
  })
  it("projette la trésorerie semaine après semaine", () => {
    const rows = projectCash(1000, ["a", "b"], new Map([["a", 500]]), new Map([["b", 2000]]))
    assert.deepEqual(rows.map((row) => row.solde), [1500, -500])
  })
})

import { applyDecisions, anomalyKey } from "./watch"

describe("décisions sur les anomalies", () => {
  const row = { code: "REMISES_FORTES", domaine: "prix" as const, gravite: "moyenne" as const, titre: "Remises : Sami", detail: "x", montant: 120.4, vendeur: "Sami" }
  const at = new Date("2026-11-20T10:00:00Z")
  it("masque une anomalie justifiée tant qu'elle ne change pas", () => {
    const [same] = applyDecisions([row], [{ key: anomalyKey(row), fingerprint: "120", status: "JUSTIFIEE", until: null, reason: "promo", userId: "u", createdAt: at }])
    assert.equal(same.etat, "justifiee")
    const [grown] = applyDecisions([{ ...row, montant: 300 }], [{ key: anomalyKey(row), fingerprint: "120", status: "JUSTIFIEE", until: null, reason: "promo", userId: "u", createdAt: at }])
    assert.equal(grown.etat, "active")
    assert.equal(grown.changee, true)
  })
  it("reporte jusqu'à la date puis réactive, et une annulation lève la décision", () => {
    const decision = { key: anomalyKey(row), fingerprint: "120", status: "REPORTEE", until: new Date("2026-11-30T00:00:00Z"), reason: null, userId: "u", createdAt: at }
    assert.equal(applyDecisions([row], [decision], new Date("2026-11-26T00:00:00Z"))[0].etat, "reportee")
    assert.equal(applyDecisions([row], [decision], new Date("2026-12-01T00:00:00Z"))[0].etat, "active")
    const undo = { ...decision, status: "ANNULEE", until: null, createdAt: new Date("2026-11-21T00:00:00Z") }
    assert.equal(applyDecisions([row], [decision, undo], new Date("2026-11-26T00:00:00Z"))[0].etat, "active")
  })
})
