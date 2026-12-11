import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"
import {
  requireAmenShopCustomerSecret,
  signAmenShopCustomerToken,
  verifyAmenShopCustomerToken,
} from "./amen-shop-customer"
import {
  requireTritonisShopCustomerSecret,
  signTritonisShopCustomerToken,
  verifyTritonisShopCustomerToken,
} from "./tritonis-shop-customer"

const FALLBACKS = ["amen-shop-dev-secret", "tritonis-shop-dev-secret"] as const

function withClearedAuthSecrets<T>(fn: () => T): T {
  const prevNext = process.env.NEXTAUTH_SECRET
  const prevAuth = process.env.AUTH_SECRET
  delete process.env.NEXTAUTH_SECRET
  delete process.env.AUTH_SECRET
  try {
    return fn()
  } finally {
    if (prevNext === undefined) delete process.env.NEXTAUTH_SECRET
    else process.env.NEXTAUTH_SECRET = prevNext
    if (prevAuth === undefined) delete process.env.AUTH_SECRET
    else process.env.AUTH_SECRET = prevAuth
  }
}

function withAuthSecret<T>(value: string, key: "AUTH_SECRET" | "NEXTAUTH_SECRET", fn: () => T): T {
  const prevNext = process.env.NEXTAUTH_SECRET
  const prevAuth = process.env.AUTH_SECRET
  delete process.env.NEXTAUTH_SECRET
  delete process.env.AUTH_SECRET
  process.env[key] = value
  try {
    return fn()
  } finally {
    if (prevNext === undefined) delete process.env.NEXTAUTH_SECRET
    else process.env.NEXTAUTH_SECRET = prevNext
    if (prevAuth === undefined) delete process.env.AUTH_SECRET
    else process.env.AUTH_SECRET = prevAuth
  }
}

describe("secrets cookies boutique (H-01)", () => {
  it("refuse si AUTH_SECRET et NEXTAUTH_SECRET sont absents", () => {
    withClearedAuthSecrets(() => {
      assert.throws(
        () => requireAmenShopCustomerSecret(),
        /AUTH_SECRET ou NEXTAUTH_SECRET/,
      )
      assert.throws(
        () => requireTritonisShopCustomerSecret(),
        /AUTH_SECRET ou NEXTAUTH_SECRET/,
      )
      assert.throws(() =>
        signAmenShopCustomerToken({
          sub: "c1",
          email: "a@b.c",
          name: "A",
          exp: Date.now() + 60_000,
        }),
      )
      assert.throws(() =>
        signTritonisShopCustomerToken({
          sub: "c1",
          email: "a@b.c",
          name: "A",
          exp: Date.now() + 60_000,
        }),
      )
    })
  })

  it("refuse une valeur vide ou uniquement des espaces", () => {
    withAuthSecret("   ", "AUTH_SECRET", () => {
      assert.throws(() => requireAmenShopCustomerSecret(), /AUTH_SECRET ou NEXTAUTH_SECRET/)
      assert.throws(() => requireTritonisShopCustomerSecret(), /AUTH_SECRET ou NEXTAUTH_SECRET/)
    })
  })

  it("accepte AUTH_SECRET et signe/vérifie un jeton Amen Shop", () => {
    withAuthSecret("secret-test-amen-shop-24chars", "AUTH_SECRET", () => {
      assert.equal(requireAmenShopCustomerSecret(), "secret-test-amen-shop-24chars")
      const token = signAmenShopCustomerToken({
        sub: "cust-1",
        email: "client@example.com",
        name: "Client",
        exp: Date.now() + 60_000,
      })
      const payload = verifyAmenShopCustomerToken(token)
      assert.deepEqual(payload, {
        sub: "cust-1",
        email: "client@example.com",
        name: "Client",
      })
    })
  })

  it("accepte NEXTAUTH_SECRET et signe/vérifie un jeton Tritonis Shop", () => {
    withAuthSecret("secret-test-tritonis-shop-24", "NEXTAUTH_SECRET", () => {
      assert.equal(requireTritonisShopCustomerSecret(), "secret-test-tritonis-shop-24")
      const token = signTritonisShopCustomerToken({
        sub: "cust-2",
        email: "buyer@example.com",
        name: "Buyer",
        exp: Date.now() + 60_000,
      })
      const payload = verifyTritonisShopCustomerToken(token)
      assert.deepEqual(payload, {
        sub: "cust-2",
        email: "buyer@example.com",
        name: "Buyer",
      })
    })
  })

  it("ne contient plus les fallbacks hardcodés amen/tritonis-shop-dev-secret", () => {
    const root = path.join(process.cwd(), "lib")
    const sources = [
      readFileSync(path.join(root, "amen-shop-customer.ts"), "utf8"),
      readFileSync(path.join(root, "tritonis-shop-customer.ts"), "utf8"),
    ].join("\n")
    for (const fallback of FALLBACKS) {
      assert.equal(sources.includes(fallback), false, `fallback encore présent: ${fallback}`)
    }
  })
})
