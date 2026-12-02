import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { ageBucket, periodShare } from "./analyses-extra"

describe("analyses : crédits et marge nette", () => {
  it("range une créance par ancienneté", () => {
    assert.equal(ageBucket(0), "0-30")
    assert.equal(ageBucket(45), "31-60")
    assert.equal(ageBucket(90), "61-90")
    assert.equal(ageBucket(120), "90+")
  })
  it("compte la part d'un mois couverte par la période", () => {
    assert.equal(periodShare("2026-11", new Date(2026, 10, 1), new Date(2026, 11, 1)), 1)
    assert.ok(Math.abs(periodShare("2026-11", new Date(2026, 10, 16), new Date(2026, 11, 1)) - 0.5) < 0.01)
    assert.equal(periodShare("2026-10", new Date(2026, 10, 1), new Date(2026, 11, 1)), 0)
  })
})
