import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { parsePublicQuoteRequest } from "./appsec-validation"
import { forwardedClientIp, scopedThrottleKeys } from "./appsec-login-guard"

describe("AppSec — validation de la demande de devis publique (Server Action createQuoteRequest)", () => {
  const valid = { name: "  Ali Ben Salah ", email: "ALI@Example.com ", message: "Bonjour", vehicleId: "ck123" }

  it("normalise un envoi valide", () => {
    const parsed = parsePublicQuoteRequest(valid)
    assert.equal(parsed.ok, true)
    if (!parsed.ok) return
    assert.equal(parsed.value.name, "Ali Ben Salah")
    assert.equal(parsed.value.email, "ali@example.com")
    assert.equal(parsed.value.source, "vehicle_page")
  })

  it("refuse les entrées sans nom/e-mail valides ou de type inattendu", () => {
    assert.equal(parsePublicQuoteRequest({ ...valid, email: "pas-un-email" }).ok, false)
    assert.equal(parsePublicQuoteRequest({ ...valid, name: "" }).ok, false)
    assert.equal(parsePublicQuoteRequest({ ...valid, name: "x".repeat(121) }).ok, false)
    assert.equal(parsePublicQuoteRequest({ ...valid, message: "x".repeat(4001) }).ok, false)
    assert.equal(parsePublicQuoteRequest({ ...valid, vehicleId: { not: null } }).ok, false)
    assert.equal(parsePublicQuoteRequest(null).ok, false)
    assert.equal(parsePublicQuoteRequest("name=x").ok, false)
  })

  it("bloque le mass assignment : champs inconnus et métadonnées libres retirés", () => {
    const parsed = parsePublicQuoteRequest({
      ...valid,
      status: "CONVERTED",
      businessUnit: "AMEN",
      convertedToQuoteId: "q1",
      metadata: { vehicleName: "Hilux", referrer: "https://site/x" + "y".repeat(2000), isAdmin: true, __proto__: { polluted: 1 } },
    })
    assert.equal(parsed.ok, true)
    if (!parsed.ok) return
    const value = parsed.value as Record<string, unknown>
    assert.equal(value.status, undefined)
    assert.equal(value.businessUnit, undefined)
    assert.equal(value.convertedToQuoteId, undefined)
    assert.deepEqual(Object.keys(parsed.value.metadata ?? {}).sort(), ["referrer", "vehicleName"])
    assert.equal(parsed.value.metadata?.referrer?.length, 500)
  })

  it("ramène une source inconnue à la valeur par défaut", () => {
    const parsed = parsePublicQuoteRequest({ ...valid, source: "<script>" })
    assert.equal(parsed.ok && parsed.value.source, "vehicle_page")
  })
})

describe("AppSec — limitation des connexions clients", () => {
  it("préfixe les clés par espace : un échec boutique ne verrouille pas un compte staff", () => {
    const keys = scopedThrottleKeys("gros", " Client@Example.com ", "203.0.113.9")
    assert.deepEqual(keys, [
      { kind: "email", value: "gros|client@example.com" },
      { kind: "ip", value: "gros|203.0.113.9" },
    ])
    assert.notDeepEqual(scopedThrottleKeys("tritonis-shop", "a@b.c", "1.1.1.1"), scopedThrottleKeys("gros", "a@b.c", "1.1.1.1"))
  })

  it("ignore les clés vides", () => {
    assert.deepEqual(scopedThrottleKeys("amen-client", "", ""), [
      { kind: "email", value: "" },
      { kind: "ip", value: "" },
    ])
  })

  it("prend la première adresse de X-Forwarded-For", () => {
    assert.equal(forwardedClientIp("198.51.100.7, 10.0.0.1"), "198.51.100.7")
    assert.equal(forwardedClientIp(null, "192.0.2.1"), "192.0.2.1")
    assert.equal(forwardedClientIp(undefined, undefined), "")
  })
})
