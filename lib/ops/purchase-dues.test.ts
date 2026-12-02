import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { buildSchedule, dueBucket, dueStates } from "./purchase-dues"

describe("échéancier fournisseur", () => {
  it("découpe 30/30/40 et met l'arrondi sur la dernière échéance", () => {
    const rows = buildSchedule(1_000_001, [
      { dueDate: new Date("2026-12-24"), pct: 30, method: "CHECK", reference: "CH-1" },
      { dueDate: new Date("2027-01-23"), pct: 30, method: "CHECK", reference: "CH-2" },
      { dueDate: new Date("2027-02-22"), pct: 40, method: "CHECK", reference: "CH-3" },
    ])
    assert.deepEqual(rows.map((row) => row.amountMillimes), [300_000, 300_000, 400_001])
  })

  it("refuse un total différent de 100 %", () => {
    assert.throws(() => buildSchedule(1_000_000, [{ dueDate: new Date("2026-12-24"), pct: 50, method: "TRANSFER", reference: null }]))
  })

  it("solde les échéances dans l'ordre des dates", () => {
    const dues = [
      { id: "b", dueDate: new Date("2027-01-23"), amountMillimes: 300_000, method: "CHECK", reference: null },
      { id: "a", dueDate: new Date("2026-12-24"), amountMillimes: 300_000, method: "CHECK", reference: null },
    ]
    const states = dueStates(dues, 450_000)
    assert.deepEqual(states.map((due) => [due.id, due.state, due.remaining]), [["a", "soldee", 0], ["b", "partielle", 150_000]])
  })

  it("classe les échéances par urgence", () => {
    const now = new Date("2026-11-24T10:00:00Z")
    assert.equal(dueBucket(new Date("2026-11-20"), now), "retard")
    assert.equal(dueBucket(new Date("2026-11-28"), now), "semaine")
    assert.equal(dueBucket(new Date("2026-12-15"), now), "mois")
  })
})
