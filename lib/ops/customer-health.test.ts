import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { customerHealth, methodAllowedFor } from "./customer-health"
import { canSeeCustomer, customerScope } from "./access"

const NOW = Date.parse("2026-12-01T10:00:00Z")
const daysAgo = (days: number) => new Date(NOW - days * 86_400_000).toISOString()

describe("santé commerciale du client", () => {
  it("client à jour : vert, tout permis", () => {
    const health = customerHealth({ now: NOW })
    assert.equal(health.level, "ok")
    assert.equal(health.allowed, "ANY")
  })

  it("retard court : orange ; retard de 30 jours ou plus : rouge", () => {
    assert.equal(customerHealth({ now: NOW, debts: [{ totalMillimes: 100_000, paidMillimes: 0, dueDate: daysAgo(5) }] }).level, "warn")
    const late = customerHealth({ now: NOW, debts: [{ totalMillimes: 100_000, paidMillimes: 0, dueDate: daysAgo(45) }] })
    assert.equal(late.level, "danger")
    assert.equal(late.title, "Retard de 45 j")
  })

  it("sans échéance : délai de paiement du client depuis la date de la pièce", () => {
    const health = customerHealth({ now: NOW, paymentDays: 7, debts: [{ totalMillimes: 50_000, paidMillimes: 0, createdAt: daysAgo(10) }] })
    assert.equal(health.level, "warn")
  })

  it("plafond atteint : rouge", () => {
    assert.equal(customerHealth({ now: NOW, creditLimitMillimes: 100_000, debts: [{ totalMillimes: 100_000, paidMillimes: 0, dueDate: daysAgo(-5) }] }).level, "danger")
  })

  it("comptant seulement et bloqué", () => {
    const cash = customerHealth({ now: NOW, saleStatus: "CASH_ONLY" })
    assert.equal(cash.allowed, "CASH")
    const blocked = customerHealth({ now: NOW, saleStatus: "BLOCKED", alertNote: "Chèque impayé" })
    assert.equal(blocked.level, "blocked")
    assert.equal(blocked.allowed, "NONE")
    assert.ok(blocked.lines.includes("Chèque impayé"))
    assert.equal(methodAllowedFor("CASH_ONLY", "CREDIT"), false)
    assert.equal(methodAllowedFor("CASH_ONLY", "CHECK"), false)
    assert.equal(methodAllowedFor("CASH_ONLY", "CASH"), true)
    assert.equal(methodAllowedFor("BLOCKED", "CASH"), false)
    assert.equal(methodAllowedFor("NORMAL", "TRAITE"), true)
  })

  it("une consigne écrite passe en orange", () => {
    assert.equal(customerHealth({ now: NOW, alertNote: "Toujours payer en espèces" }).level, "warn")
  })
})

describe("catégories permises au vendeur", () => {
  const base = { seeAll: false, sellerUserId: "u1", zoneIds: ["z1"], categories: ["EPICERIE"] }
  it("dans sa zone : seulement ses catégories", () => {
    assert.equal(canSeeCustomer({ ...base, customerSellerUserId: null, customerZoneId: "z1", customerCategory: "EPICERIE" }), true)
    assert.equal(canSeeCustomer({ ...base, customerSellerUserId: null, customerZoneId: "z1", customerCategory: "GROSSISTE" }), false)
  })
  it("un client qui lui est attribué reste visible, quelle que soit la catégorie", () => {
    assert.equal(canSeeCustomer({ ...base, customerSellerUserId: "u1", customerZoneId: "z9", customerCategory: "GROSSISTE" }), true)
  })
  it("sans catégorie choisie : toutes", () => {
    assert.equal(canSeeCustomer({ ...base, categories: [], customerSellerUserId: null, customerZoneId: "z1", customerCategory: "GROSSISTE" }), true)
  })
  it("le filtre de base suit la même règle", () => {
    assert.deepEqual(customerScope({ seeAllClients: true, userId: "u1", zoneIds: [] }), {})
    const scope = customerScope({ seeAllClients: false, userId: "u1", zoneIds: ["z1"], categories: ["EPICERIE"] }) as { OR: Array<Record<string, unknown>> }
    assert.deepEqual(scope.OR[1], { zoneId: { in: ["z1"] }, category: { in: ["EPICERIE"] } })
  })
})
