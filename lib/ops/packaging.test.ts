import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { costIn, formatUnits, lineLabel, packSizeFor, priceIn, sellsByUnit, splitUnits, unitPriceOf, valueOf } from "./packaging"
import { nextAverageCost } from "./stock"

const carton12 = { unitsPerCarton: 12, unitPremiumBp: 0, unitSale: true }

describe("cartons et pièces", () => {
  it("un article sans carton ne change pas", () => {
    const simple = { unitsPerCarton: 1 }
    assert.equal(packSizeFor(simple, "CARTON"), 1)
    assert.equal(priceIn(5_000, simple, "UNIT"), 5_000)
    assert.equal(formatUnits(7, simple), "7")
    assert.equal(sellsByUnit(simple), false)
    assert.equal(lineLabel("Eau", simple, 1), "Eau")
  })

  it("calcule le prix de la pièce depuis le carton, avec la majoration", () => {
    assert.equal(unitPriceOf(12_000, carton12), 1_000)
    assert.equal(unitPriceOf(12_000, { ...carton12, unitPremiumBp: 1000 }), 1_100)
    assert.equal(priceIn(12_000, carton12, "CARTON"), 12_000)
    assert.equal(priceIn(10_000, carton12, "UNIT"), 833)
  })

  it("coût d'une ligne : carton entier ou pièce", () => {
    assert.equal(costIn(9_600, carton12, 12), 9_600)
    assert.equal(costIn(9_600, carton12, 1), 800)
  })

  it("affiche et découpe les quantités", () => {
    assert.deepEqual(splitUnits(30, carton12), { cartons: 2, units: 6 })
    assert.equal(formatUnits(30, carton12), "2 ct + 6 pc")
    assert.equal(formatUnits(24, carton12), "2 ct")
    assert.equal(formatUnits(5, carton12), "5 pc")
    assert.equal(lineLabel("Lait", carton12, 12), "Lait · carton de 12")
    assert.equal(lineLabel("Lait", carton12, 1), "Lait · à la pièce")
  })

  it("valeur du stock en pièces au prix du carton", () => {
    assert.equal(valueOf(30, 12_000, carton12), 30_000)
  })

  it("prix de revient moyen par carton avec un stock en pièces", () => {
    // 24 pièces à 9,600 le carton, on reçoit 2 cartons (24 pièces) pour 21,600 en tout (10,800 le carton).
    assert.equal(nextAverageCost(24, 9_600, 24, 21_600 * 12), 10_200)
  })

  it("la vente à la pièce peut être interdite", () => {
    assert.equal(sellsByUnit({ ...carton12, unitSale: false }), false)
  })
})
