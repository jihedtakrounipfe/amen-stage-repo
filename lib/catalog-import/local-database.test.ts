import assert from "node:assert/strict"
import test from "node:test"
import { parseDatabaseTarget } from "./local-database"

const user = "fyp_engineering"
const secret = "secret-de-test"

function url(database: string, host: string, port: string) {
  return `mysql://${user}:${secret}@${host}:${port}/${database}`
}

test("fyp_engineering_http est acceptee sur les deux cibles locales", () => {
  const local = parseDatabaseTarget(url("fyp_engineering_http", "127.0.0.1", "3307"))
  const compose = parseDatabaseTarget(url("fyp_engineering_http", "mysql", "3306"))
  assert.equal(local.database, "fyp_engineering_http")
  assert.equal(local.host, "127.0.0.1")
  assert.equal(local.port, "3307")
  assert.equal(compose.database, "fyp_engineering_http")
  assert.equal(compose.host, "mysql")
  assert.equal(compose.port, "3306")
  assert.equal(local.user, user)
})

test("fyp_engineering reste acceptee sur les deux cibles locales", () => {
  const local = parseDatabaseTarget(url("fyp_engineering", "127.0.0.1", "3307"))
  const compose = parseDatabaseTarget(url("fyp_engineering", "mysql", "3306"))
  assert.equal(local.database, "fyp_engineering")
  assert.equal(compose.database, "fyp_engineering")
})

test("fyp_engineering_http est refusee hors des cibles locales", () => {
  assert.throws(() => parseDatabaseTarget(url("fyp_engineering_http", "db.example.com", "3306")))
  assert.throws(() => parseDatabaseTarget(url("fyp_engineering_http", "mysql.amenglobal.tn", "3306")))
  assert.throws(() => parseDatabaseTarget(url("fyp_engineering_http", "blob.vercel-storage.com", "3306")))
  assert.throws(() => parseDatabaseTarget(url("fyp_engineering_http", "203.0.113.10", "3306")))
  assert.throws(() => parseDatabaseTarget(url("fyp_engineering_http", "127.0.0.1", "3306")))
})

test("une base de production ou un nom non autorise est refuse", () => {
  assert.throws(() => parseDatabaseTarget(url("production", "127.0.0.1", "3307")))
  assert.throws(() => parseDatabaseTarget(url("fyp_engineering_http_backup", "127.0.0.1", "3307")))
  assert.throws(() => parseDatabaseTarget(url("fyp_engineering2", "mysql", "3306")))
})

test("les hotes externes restent refuses pour fyp_engineering", () => {
  assert.throws(() => parseDatabaseTarget(url("fyp_engineering", "db.tritonismotors.com", "3306")))
  assert.throws(() => parseDatabaseTarget(url("fyp_engineering", "db.example.ca", "3306")))
  assert.throws(() => parseDatabaseTarget(`mysql://autre:${secret}@127.0.0.1:3307/fyp_engineering`))
})
