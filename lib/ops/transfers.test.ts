import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { mergeTransferLines, receptionStatus, shortValue } from "./transfers"

describe("bons de transfert", () => {
  it("regroupe un même article et ignore les quantités nulles", () => {
    assert.deepEqual(mergeTransferLines([
      { productId: "a", qty: 6 },
      { productId: "b", qty: 0 },
      { productId: "a", qty: 3 },
      { productId: "", qty: 4 },
    ]), [{ productId: "a", qty: 9 }])
  })
  it("met en écart une réception incomplète", () => {
    assert.equal(receptionStatus([{ qtySent: 12, qtyReceived: 12 }]), "RECEIVED")
    assert.equal(receptionStatus([{ qtySent: 12, qtyReceived: 12 }, { qtySent: 6, qtyReceived: 5 }]), "ECART")
  })
  it("valorise le manque au coût du carton", () => {
    assert.equal(shortValue({ qtySent: 12, qtyReceived: 9, costMillimes: 6000 }, 6), 3000)
    assert.equal(shortValue({ qtySent: 12, qtyReceived: null, costMillimes: 6000 }, 6), 0)
  })
})
