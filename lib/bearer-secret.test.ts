import assert from "node:assert/strict"
import test from "node:test"
import { bearerAuthorization, requireBearer } from "./bearer-secret"

const SECRET = "secret-de-test-unitaire-32charsx"

test("un secret absent, court ou incorrect est refuse", () => {
  assert.equal(requireBearer(null, SECRET), "rejected")
  assert.equal(requireBearer("Bearer " + SECRET, undefined), "rejected")
  assert.equal(requireBearer("Bearer " + SECRET, "trop-court"), "rejected")
  assert.equal(requireBearer("Bearer " + "z".repeat(32), SECRET), "rejected")
})

test("le bon secret est accepte sans journaliser sa valeur", () => {
  assert.equal(bearerAuthorization("Bearer " + SECRET, SECRET), "accepted")
  assert.equal(bearerAuthorization(null, SECRET), "absent")
})
