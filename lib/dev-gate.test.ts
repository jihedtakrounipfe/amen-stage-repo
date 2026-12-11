import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  DEV_GATE_COOKIE,
  DEV_GATE_MIN_LENGTH,
  devGateCookieOptions,
  devGateCookieValue,
  devGatePasswordMatches,
  readDevGatePassword,
  safeEqual,
} from "./dev-gate"

const PASSWORD = "test-gate-password"

describe("mot de passe du gate de chantier", () => {
  it("refuse une configuration absente, vide ou trop courte", () => {
    assert.equal(readDevGatePassword(undefined).ok, false)
    assert.equal(readDevGatePassword("").ok, false)
    assert.equal(readDevGatePassword("court").ok, false)
    assert.equal(readDevGatePassword(` ${PASSWORD}`).ok, false)
    assert.equal("court".length < DEV_GATE_MIN_LENGTH, true)
  })

  it("accepte un mot de passe configuré sans valeur par défaut", () => {
    const read = readDevGatePassword(PASSWORD)
    assert.equal(read.ok, true)
    if (read.ok) assert.equal(read.password, PASSWORD)
  })

  it("n'accepte que le mot de passe configuré", async () => {
    assert.equal(await devGatePasswordMatches("autre-mot-de-passe", PASSWORD), false)
    assert.equal(await devGatePasswordMatches(PASSWORD, PASSWORD), true)
  })

  it("ne pose un cookie forgeable ni dans le nom ni dans la valeur", async () => {
    const value = await devGateCookieValue(PASSWORD)
    assert.equal(DEV_GATE_COOKIE, "dev-auth")
    assert.notEqual(value, "authenticated")
    assert.equal(safeEqual(value, await devGateCookieValue(PASSWORD)), true)
    assert.equal(safeEqual(value, "authenticated"), false)
    const options = devGateCookieOptions(true)
    assert.equal(options.httpOnly, true)
    assert.equal(options.secure, true)
    assert.equal(options.sameSite, "lax")
    assert.equal(options.path, "/")
    assert.equal("domain" in options, false)
  })
})
