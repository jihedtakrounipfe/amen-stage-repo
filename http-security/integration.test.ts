import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import path from "node:path"
import test from "node:test"
import { fileURLToPath, pathToFileURL } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

test("les handlers HTTP reels respectent les acces sur la base temporaire", () => {
  const register = pathToFileURL(path.join(root, "http-security", "integration-register.mjs")).href
  const env: NodeJS.ProcessEnv = { ...process.env, HTTP_TEST_ISOLATE: "1", HTTP_TEST_WRITES: "1" }
  delete env.ANTHROPIC_API_KEY
  delete env.GEMINI_API_KEY
  delete env.GOOGLE_CLIENT_ID
  delete env.GOOGLE_CLIENT_SECRET
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "--import", register, "./http-security/probe-integration.ts"],
    { cwd: root, env, encoding: "utf8" },
  )
  const output = `${result.stdout}\n${result.stderr}`.replace(/mysql:\/\/[^\s@]+@/g, "mysql://[masque]@")
  const line = result.stdout.trim().split(/\r?\n/).find((item) => item.startsWith('{"scenarios"'))
  assert.equal(result.status, 0, output.slice(-2000))
  assert.ok(line, output.slice(-2000))
  const payload = JSON.parse(line) as {
    scenarios: Array<{ id: string; ok: boolean }>
    failed: number
    residual: Record<string, number>
    external: string[]
  }
  assert.equal(payload.failed, 0)
  assert.equal(payload.scenarios.length >= 30, true)
  assert.equal(payload.scenarios.every((item) => item.ok), true)
  assert.deepEqual(payload.residual, { users: 0, documents: 0, shares: 0, reports: 0, permissions: 0, insights: 0 })
  assert.equal(payload.external.includes("anthropic"), false)
  assert.equal(payload.external.includes("gemini"), false)
  assert.equal(output.includes("3307"), false)
})
