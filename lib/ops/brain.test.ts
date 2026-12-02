import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { workingDays } from "./brain"

describe("conseiller IA", () => {
  it("planifie du lundi au samedi, sans dimanche", () => {
    const days = workingDays(12, new Date("2026-11-26T10:00:00Z"))
    assert.equal(days.length, 12)
    assert.equal(days[0].date, "2026-11-27")
    assert.ok(days.every((day) => new Date(`${day.date}T12:00:00Z`).getUTCDay() !== 0))
  })
})
