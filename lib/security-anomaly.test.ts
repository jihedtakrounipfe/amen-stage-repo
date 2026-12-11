import assert from "node:assert/strict"
import test from "node:test"
import { createAnomalyDetector, DEFAULT_ANOMALY_RULES } from "./security-anomaly"

function clock(start = 1_000_000) {
  let t = start
  return { now: () => t, advance: (ms: number) => { t += ms } }
}

test("echecs repetes par IP : detection au seuil puis anti-spam dans la fenetre", () => {
  const c = clock()
  const detector = createAnomalyDetector({ now: c.now })
  const fired: string[] = []
  for (let i = 0; i < 9; i += 1) {
    assert.deepEqual(detector.observe({ event: "auth.login_failure", ip_hash: "ip1" }).filter((d) => d.scope === "ip"), [])
    c.advance(1000)
  }
  const at10 = detector.observe({ event: "auth.login_failure", ip_hash: "ip1" })
  assert.equal(at10.length, 1)
  assert.equal(at10[0].rule, "auth_failures_ip")
  assert.equal(at10[0].count, 10)
  assert.equal(at10[0].window_s, 300)
  for (let i = 0; i < 50; i += 1) fired.push(...detector.observe({ event: "auth.login_failure", ip_hash: "ip1" }).map((d) => d.rule))
  assert.deepEqual(fired, [])
  c.advance(5 * 60_000)
  for (let i = 0; i < 10; i += 1) fired.push(...detector.observe({ event: "auth.login_failure", ip_hash: "ip1" }).map((d) => d.rule))
  assert.deepEqual(fired, ["auth_failures_ip"])
})

test("echecs etales hors fenetre glissante : aucune detection", () => {
  const c = clock()
  const detector = createAnomalyDetector({ now: c.now })
  for (let i = 0; i < 30; i += 1) {
    assert.deepEqual(detector.observe({ event: "auth.login_failure", ip_hash: "slow" }), [])
    c.advance(40_000)
  }
})

test("echecs repetes sur un compte depuis plusieurs IP", () => {
  const c = clock()
  const detector = createAnomalyDetector({ now: c.now })
  const rules: string[] = []
  for (let i = 0; i < 5; i += 1) {
    rules.push(...detector.observe({ event: "auth.login_failure", ip_hash: `ip${i}`, account_ref: "acc" }).map((d) => d.rule))
    c.advance(60_000)
  }
  assert.deepEqual(rules, ["auth_failures_account"])
})

test("enumeration de jetons de partage par IP et globale", () => {
  const c = clock()
  const detector = createAnomalyDetector({ now: c.now })
  const rules: string[] = []
  for (let i = 0; i < 10; i += 1) rules.push(...detector.observe({ event: "share.token_invalid", ip_hash: "scanner" }).map((d) => d.rule))
  assert.deepEqual(rules, ["share_token_enumeration"])
  const global: string[] = []
  for (let i = 0; i < 40; i += 1) global.push(...detector.observe({ event: "share.token_invalid", ip_hash: `distributed-${i}` }).map((d) => d.rule))
  assert.deepEqual(global, ["share_token_enumeration_global"])
})

test("rafale de refus d autorisation", () => {
  const detector = createAnomalyDetector({ now: () => 5 })
  const rules = new Set<string>()
  for (let i = 0; i < 20; i += 1) {
    for (const d of detector.observe({ event: "authz.denied", ip_hash: "ipx", user_ref: "u1" })) rules.add(d.rule)
  }
  assert.deepEqual([...rules].sort(), ["authz_denied_burst", "authz_denied_user"])
})

test("memoire bornee : nombre de cles et d horodatages limites", () => {
  const c = clock()
  const detector = createAnomalyDetector({ now: c.now, maxKeysPerRule: 100 })
  for (let i = 0; i < 10_000; i += 1) detector.observe({ event: "share.token_invalid", ip_hash: `ip-${i}` })
  // une règle par IP (<= 100 clés) + la règle globale (1 clé)
  assert.ok(detector.size() <= 101, `taille ${detector.size()}`)
  c.advance(10 * 60_000)
  for (let i = 0; i < 300; i += 1) detector.observe({ event: "share.token_invalid", ip_hash: `new-${i}` })
  assert.ok(detector.size() <= 101)
  detector.reset()
  assert.equal(detector.size(), 0)
})

test("les entrees expirees sont purgees par TTL", () => {
  const c = clock()
  const detector = createAnomalyDetector({ now: c.now })
  for (let i = 0; i < 200; i += 1) detector.observe({ event: "auth.login_failure", ip_hash: `old-${i}` })
  assert.equal(detector.size(), 200)
  c.advance(16 * 60_000)
  for (let i = 0; i < 64; i += 1) detector.observe({ event: "auth.login_failure", ip_hash: "fresh" })
  assert.ok(detector.size() < 50, `taille ${detector.size()}`)
})

test("evenements sans cle ou non suivis ignores", () => {
  const detector = createAnomalyDetector()
  assert.deepEqual(detector.observe({ event: "auth.login_success", ip_hash: "a" }), [])
  assert.deepEqual(detector.observe({ event: "auth.login_failure" }), [])
  assert.equal(detector.size(), 0)
  assert.ok(DEFAULT_ANOMALY_RULES.every((rule) => rule.threshold > 1 && rule.windowMs >= 60_000))
})
