import { test } from "node:test"
import assert from "node:assert/strict"
import { returnableLines, returnPrice } from "./returns"

test("retournable : vendu moins déjà repris, au prix d'origine", () => {
  const rows = returnableLines(
    [
      { productId: "a", qty: 3, packSize: 12, unitHtMillimes: 24_000 },
      { productId: "a", qty: 4, packSize: 1, unitHtMillimes: 2_100 },
      { productId: "b", qty: 2, packSize: 1, unitHtMillimes: 5_000 },
      { productId: null, qty: 1, packSize: 1, unitHtMillimes: 9_000 },
    ],
    [
      { productId: "a", qty: 1, packSize: 12, unitHtMillimes: 24_000 },
      { productId: "b", qty: 5, packSize: 1, unitHtMillimes: 5_000 },
    ],
  )
  const a = rows.find((row) => row.productId === "a")!
  assert.equal(a.soldPieces, 40)
  assert.equal(a.pieces, 28)
  assert.equal(a.packSize, 12)
  assert.equal(returnPrice(a, 12), 24_000)
  assert.equal(returnPrice(a, 1), 2_100)
  // Jamais négatif, même si on a déjà trop repris.
  assert.equal(rows.find((row) => row.productId === "b")!.pieces, 0)
  assert.equal(rows.length, 2)
})

test("prix d'un conditionnement absent de la vente : prix moyen à la pièce", () => {
  const [row] = returnableLines([{ productId: "a", qty: 2, packSize: 10, unitHtMillimes: 15_000 }], [])
  assert.equal(returnPrice(row, 1), 1_500)
})
