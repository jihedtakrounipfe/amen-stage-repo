import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { sortKey } from "../../app/ops/_components/data-table"

describe("tri des tableaux", () => {
  it("lit les montants en dinars", () => {
    assert.equal(sortKey("1 234,500 TND"), 1234.5)
    assert.equal(sortKey("12 TND"), 12)
    assert.equal(sortKey("−3,000 TND"), -3)
  })

  it("lit les dates et pourcentages", () => {
    assert.equal(sortKey("05/11/2026 · BL"), 20261105)
    assert.equal(sortKey("2026-11-24"), 20261124)
    assert.equal(sortKey("85,5 %"), 85.5)
  })

  it("trie le texte sans accents et met le vide à part", () => {
    assert.equal(sortKey("Épicerie Ben Salah"), "epicerie ben salah")
    assert.equal(sortKey("—"), null)
    assert.equal(sortKey("   "), null)
  })
})
