import assert from "node:assert/strict"
import test from "node:test"
import { shareFailureLog } from "./share-failure"

test("le message public et le journal n exposent pas l exception", () => {
  const leaked = "PrismaClientKnownRequestError: invalid invocation for user alice@example.com"
  const error = Object.assign(new Error(leaked), { code: "P2021" })
  const log = shareFailureLog("creation", error)
  const client = "Erreur lors de la création du partage"
  assert.equal(log.includes(leaked), false)
  assert.equal(log.includes("alice@example.com"), false)
  assert.equal(log.includes("P2021"), true)
  assert.equal(client.includes(leaked), false)
})
