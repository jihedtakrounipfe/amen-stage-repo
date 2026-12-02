import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { canSeeCustomer, canSeeLocation } from "./access"

describe("accès au stock par emplacement", () => {
  it("voit tout avec le droit « Tout le stock »", () => {
    assert.equal(canSeeLocation({ seeAllStock: true, locationIds: [] }, "depot-2"), true)
  })

  it("se limite aux emplacements attribués sinon", () => {
    const ctx = { seeAllStock: false, locationIds: ["depot-1", "van-7"] }
    assert.equal(canSeeLocation(ctx, "depot-1"), true)
    assert.equal(canSeeLocation(ctx, "van-7"), true)
    assert.equal(canSeeLocation(ctx, "van-8"), false)
    assert.equal(canSeeLocation(ctx, null), false)
  })
})

describe("accès aux clients", () => {
  const base = { seeAll: false, sellerUserId: "u1", zoneIds: ["z1"] }

  it("voit ses clients et ceux de ses zones", () => {
    assert.equal(canSeeCustomer({ ...base, customerSellerUserId: "u1", customerZoneId: null }), true)
    assert.equal(canSeeCustomer({ ...base, customerSellerUserId: "u2", customerZoneId: "z1" }), true)
  })

  it("ne voit pas le client d'un autre vendeur hors de ses zones", () => {
    assert.equal(canSeeCustomer({ ...base, customerSellerUserId: "u2", customerZoneId: "z2" }), false)
    assert.equal(canSeeCustomer({ ...base, customerSellerUserId: null, customerZoneId: null }), false)
  })
})
