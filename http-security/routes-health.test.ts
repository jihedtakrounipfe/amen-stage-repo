import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { NextRequest } from "next/server"
import { GET } from "../app/api/health/route"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

test("GET /api/health execute le handler et repond 200", async () => {
  const request = new NextRequest("http://127.0.0.1:3000/api/health")
  assert.equal(request.method, "GET")
  assert.equal(request.nextUrl.pathname, "/api/health")

  const response = GET()

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: "ok" })
  assert.equal(response.headers.get("cache-control"), "no-store")
  assert.match(response.headers.get("content-type") ?? "", /^application\/json/)
})

test("la reponse health ne contient ni secret ni en-tete interne", async () => {
  const response = GET()
  const body = await response.text()

  assert.equal(body, JSON.stringify({ status: "ok" }))
  assert.equal(response.headers.get("set-cookie"), null)
  assert.equal(response.headers.get("x-powered-by"), null)
})

test("le module health ne reference ni base ni appel reseau", () => {
  const source = readFileSync(path.join(root, "app", "api", "health", "route.ts"), "utf8")
  for (const token of ["prisma", "mysql", "fetch(", "DATABASE_URL", "process.env"]) {
    assert.equal(source.includes(token), false, token)
  }
})
