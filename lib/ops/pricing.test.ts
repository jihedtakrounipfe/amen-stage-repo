import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { listPrice } from "./pricing"

const product = { sellMillimes: 1_000, semiMillimes: 900, shopMillimes: 1_200 }

describe("prix catalogue", () => {
  it("applique le prix client final à la caisse magasin", () => {
    assert.equal(listPrice(product, { channel: "MAGASIN" }), 1_200)
  })
  it("applique le semi-gros aux demi-grossistes", () => {
    assert.equal(listPrice(product, { channel: "TERRAIN", customerCategory: "DEMI_GROS" }), 900)
  })
  it("retombe sur le prix de gros sinon ou si le prix est vide", () => {
    assert.equal(listPrice(product, { channel: "TERRAIN", customerCategory: "EPICERIE" }), 1_000)
    assert.equal(listPrice({ sellMillimes: 1_000 }, { channel: "MAGASIN", customerCategory: "DEMI_GROS" }), 1_000)
  })
})
