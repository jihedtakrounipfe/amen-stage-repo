import assert from "node:assert/strict"
import test from "node:test"
import { LIVE_MYSQL_ENABLED, openDisposableConnection } from "./connection-gate"
import { assertHttpWrite, httpWritesEnabled } from "./write-gate"

const accepted = "mysql://fyp_http:unused@127.0.0.1:3308/fyp_engineering_http"
const closed = {}

test("l ecriture HTTP est fermee sans activation explicite", () => {
  assert.equal(LIVE_MYSQL_ENABLED, false)
  assert.equal(httpWritesEnabled(closed), false)
  assert.throws(() => assertHttpWrite(accepted, closed), /Ecriture HTTP desactivee/)
  assert.throws(() => openDisposableConnection(accepted), /Connexion MySQL interdite avant validation/)
})

test("une ecriture activee refuse toute cible autre que le serveur HTTP", () => {
  const env = { HTTP_TEST_WRITES: "1" }
  assert.throws(
    () => assertHttpWrite("mysql://fyp_http:unused@127.0.0.1:3307/fyp_engineering_http", env),
    /Port 3307 refusé/,
  )
  assert.throws(
    () => assertHttpWrite("mysql://fyp_http:unused@mysql:3306/fyp_engineering_http", env),
    /Cible Compose refusée/,
  )
  assert.throws(
    () => assertHttpWrite("mysql://fyp_engineering:unused@127.0.0.1:3308/fyp_engineering", env),
    /Cible HTTP refusée|Cible destructive refusée/,
  )
  const target = assertHttpWrite(accepted, env)
  assert.equal(`${target.user}@${target.host}:${target.port}/${target.database}`, "fyp_http@127.0.0.1:3308/fyp_engineering_http")
})
