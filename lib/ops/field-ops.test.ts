import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { openAfterPending, opTime, parseFieldOp } from "./field-ops"

const now = new Date("2026-11-24T10:00:00Z")

describe("heure d'une opération hors ligne", () => {
  it("garde l'heure du téléphone quand elle est plausible", () => {
    const at = new Date("2026-11-23T15:30:00Z").getTime()
    assert.equal(opTime(at, now).toISOString(), "2026-11-23T15:30:00.000Z")
  })

  it("remplace une heure dans le futur ou trop ancienne par maintenant", () => {
    assert.equal(opTime(now.getTime() + 3_600_000, now).getTime(), now.getTime())
    assert.equal(opTime(now.getTime() - 9 * 86_400_000, now).getTime(), now.getTime())
    assert.equal(opTime("pas une date", now).getTime(), now.getTime())
  })
})

describe("validation des opérations terrain", () => {
  it("accepte une visite avec GPS", () => {
    const result = parseFieldOp({ kind: "VISIT", key: "k1", at: 1, customerId: "c1", outcome: "CLOSED", lat: 34.4, lng: 8.7 })
    assert.ok(result.ok)
    if (result.ok && result.op.kind === "VISIT") {
      assert.equal(result.op.outcome, "CLOSED")
      assert.equal(result.op.lat, 34.4)
    }
  })

  it("ignore des coordonnées impossibles", () => {
    const result = parseFieldOp({ kind: "VISIT", key: "k1", stopId: "s1", outcome: "NOSALE", lat: 400, lng: "x" })
    assert.ok(result.ok && result.op.kind === "VISIT" && result.op.lat === null && result.op.lng === null)
  })

  it("refuse une visite sans client ni arrêt, ou un résultat inconnu", () => {
    assert.equal(parseFieldOp({ kind: "VISIT", key: "k", outcome: "SALE" }).ok, false)
    assert.equal(parseFieldOp({ kind: "VISIT", key: "k", customerId: "c", outcome: "DANCE" }).ok, false)
  })

  it("valide un encaissement", () => {
    assert.ok(parseFieldOp({ kind: "PAYMENT", key: "p", documentId: "d", method: "CHECK", amountMillimes: 50_000, dueDate: "2026-12-01" }).ok)
    assert.equal(parseFieldOp({ kind: "PAYMENT", key: "p", documentId: "d", method: "CASH", amountMillimes: 0 }).ok, false)
    assert.equal(parseFieldOp({ kind: "PAYMENT", key: "p", documentId: "d", method: "BITCOIN", amountMillimes: 10 }).ok, false)
    assert.equal(parseFieldOp({ kind: "PAYMENT", key: "p", documentId: "d", method: "CHECK", amountMillimes: 10, dueDate: "01/12" }).ok, false)
  })

  it("refuse une opération sans clé", () => {
    const result = parseFieldOp({ kind: "VISIT", customerId: "c", outcome: "SALE" })
    assert.equal(result.ok, false)
  })
})

describe("reste dû avec encaissements en attente", () => {
  const doc = { id: "d1", totalMillimes: 100_000, paidMillimes: 20_000 }

  it("déduit les espèces et chèques du jour en attente", () => {
    const pending = [
      { documentId: "d1", amountMillimes: 30_000, method: "CASH" as const, dueDate: null },
      { documentId: "d1", amountMillimes: 10_000, method: "CHECK" as const, dueDate: "2026-11-24" },
      { documentId: "d2", amountMillimes: 99_000, method: "CASH" as const, dueDate: null },
    ]
    assert.equal(openAfterPending(doc, pending, "2026-11-24"), 40_000)
  })

  it("ne déduit pas un chèque daté plus tard", () => {
    const pending = [{ documentId: "d1", amountMillimes: 30_000, method: "CHECK" as const, dueDate: "2026-12-15" }]
    assert.equal(openAfterPending(doc, pending, "2026-11-24"), 80_000)
  })
})
