import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { effectiveKeys } from "./grants"
import { canGive } from "./escalation"
import { visitScore, weekDays } from "./planning"

const now = new Date("2026-11-26T10:00:00Z")
const past = new Date("2026-11-01T00:00:00Z")
const future = new Date("2026-12-31T00:00:00Z")

describe("droits particuliers", () => {
  it("ajoute un droit accordé et en retire un, le retrait l'emporte", () => {
    const result = effectiveKeys(["a", "b"], [
      { key: "c", effect: "GRANT", startsAt: past, expiresAt: future },
      { key: "b", effect: "DENY", startsAt: past, expiresAt: null },
      { key: "c", effect: "DENY", startsAt: past, expiresAt: future },
    ], now)
    assert.deepEqual(result.keys.sort(), ["a"])
    assert.deepEqual(result.denied.sort(), ["b", "c"])
  })
  it("ignore un droit expiré ou pas encore commencé", () => {
    const result = effectiveKeys(["a"], [
      { key: "x", effect: "GRANT", startsAt: past, expiresAt: past },
      { key: "y", effect: "GRANT", startsAt: future, expiresAt: null },
    ], now)
    assert.deepEqual(result.keys, ["a"])
  })
})

describe("garde-fous", () => {
  it("la Direction donne tout sauf l'espace associés", () => {
    const direction = { role: "ADMIN", keys: [], denied: [] }
    assert.equal(canGive(direction, "amen:ops:cancel"), true)
    assert.equal(canGive(direction, "amen:ops:partnership"), false)
    assert.equal(canGive({ role: "ADMIN", keys: ["amen:ops:partnership"], denied: [] }, "amen:ops:partnership"), true)
  })
  it("on ne donne pas un droit qu'on n'a pas ou qui nous est retiré", () => {
    const assistant = { role: "AGENT", keys: ["amen:ops:users", "amen:ops:sell"], denied: ["amen:ops:sell"] }
    assert.equal(canGive(assistant, "amen:ops:finance"), false)
    assert.equal(canGive(assistant, "amen:ops:sell"), false)
    assert.equal(canGive(assistant, "amen:ops:users"), true)
  })
})

describe("planning", () => {
  it("donne la semaine du lundi au samedi", () => {
    assert.deepEqual(weekDays("2026-11-26"), ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28"])
  })
  it("rend urgent un client en retard de visite avec une créance échue", () => {
    const late = visitScore({ daysSinceVisit: 20, visitEvery: 7, daysSincePurchase: 20, buyEvery: 7, overdueDebt: 800_000, revenue90: 2_000_000 })
    const fine = visitScore({ daysSinceVisit: 2, visitEvery: 7, daysSincePurchase: 2, buyEvery: 7, overdueDebt: 0, revenue90: 0 })
    assert.equal(late.priority, "haute")
    assert.match(late.reason, /créance échue/)
    assert.ok(late.score > fine.score)
  })
})
