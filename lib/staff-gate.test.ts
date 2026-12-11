import assert from "node:assert/strict"
import test from "node:test"
import { classifyJwtAttempts, staffPageDecision } from "./staff-gate"

test("une session ADMIN ou AGENT ouvre les pages protegees", () => {
  assert.equal(staffPageDecision({ state: "ok", role: "ADMIN" }), "allow")
  assert.equal(staffPageDecision({ state: "ok", role: "AGENT" }), "allow")
})

test("un jeton absent ou illisible renvoie vers la connexion", () => {
  assert.equal(staffPageDecision({ state: "missing" }), "login")
  assert.equal(staffPageDecision({ state: "error" }), "login")
  assert.equal(staffPageDecision({ state: "ok", role: undefined }), "unauthorized")
})

test("une verification entierement en echec n est pas traitee comme une session absente", () => {
  assert.equal(classifyJwtAttempts(["throw", "throw"]), "error")
  assert.equal(classifyJwtAttempts(["empty", "empty"]), "missing")
  assert.equal(classifyJwtAttempts(["throw", "token"]), "ok")
})
