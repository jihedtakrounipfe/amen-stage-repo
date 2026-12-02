import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { checkOdometer, readKm, tourCoversSale, tourPhase } from "./tour-day"

const at = (iso: string) => new Date(iso)

describe("tournée du jour", () => {
  it("pas de tournée ou pas démarrée : vente fermée", () => {
    assert.equal(tourPhase(null), "NOT_STARTED")
    assert.equal(tourPhase({ status: "PLANNED", startedAt: null }), "NOT_STARTED")
    assert.equal(tourCoversSale(null, new Date()), false)
    assert.equal(tourCoversSale({ status: "PLANNED", startedAt: null, endedAt: null }, new Date()), false)
  })

  it("tournée en cours : vente ouverte", () => {
    const tour = { status: "IN_PROGRESS", startedAt: at("2026-11-28T07:00:00Z"), endedAt: null }
    assert.equal(tourPhase(tour), "IN_PROGRESS")
    assert.equal(tourCoversSale(tour, at("2026-11-28T10:00:00Z")), true)
  })

  it("tournée close : seule une vente faite hors ligne avant la clôture passe", () => {
    const tour = { status: "DONE", startedAt: at("2026-11-28T07:00:00Z"), endedAt: at("2026-11-28T16:00:00Z") }
    assert.equal(tourPhase(tour), "DONE")
    assert.equal(tourCoversSale(tour, at("2026-11-28T15:30:00Z")), true)
    assert.equal(tourCoversSale(tour, at("2026-11-28T16:30:00Z")), false)
  })

  it("compteur : obligatoire, jamais en baisse, pas de saut de plus de 2 000 km", () => {
    assert.ok(checkOdometer(null, 1000))
    assert.ok(checkOdometer(Number.NaN, 1000))
    assert.ok(checkOdometer(900, 1000))
    assert.ok(checkOdometer(3500, 1000))
    assert.equal(checkOdometer(1000, 1000), null)
    assert.equal(checkOdometer(1180, 1000), null)
    assert.equal(checkOdometer(52_000, null), null)
  })

  it("lit le compteur tapé avec des espaces", () => {
    assert.equal(readKm("125 430"), 125430)
    assert.equal(readKm(""), null)
    assert.ok(Number.isNaN(readKm("abc") as number))
  })
})
