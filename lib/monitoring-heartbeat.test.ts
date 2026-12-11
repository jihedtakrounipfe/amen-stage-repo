import assert from "node:assert/strict"
import test from "node:test"
import {
  MONITORING_HEARTBEAT_EVENT,
  buildMonitoringHeartbeat,
  emitMonitoringHeartbeat,
  formatMonitoringHeartbeat,
} from "./monitoring-heartbeat"

test("heartbeat : contrat security/logger (labels bornes)", () => {
  const fixed = new Date("2026-12-03T23:00:00.000Z")
  const record = buildMonitoringHeartbeat(fixed, "/api/health")
  assert.equal(record.logger, "security")
  assert.equal(record.level, "info")
  assert.equal(record.event, MONITORING_HEARTBEAT_EVENT)
  assert.equal(record.outcome, "success")
  assert.equal(record.role, "system")
  assert.equal(record.reason, "heartbeat")
  assert.equal(record.ts, "2026-12-03T23:00:00.000Z")
  assert.equal(record.route, "/api/health")
  const line = formatMonitoringHeartbeat(record)
  assert.equal(line.includes("\n"), false)
  const parsed = JSON.parse(line)
  assert.deepEqual(parsed, record)
  for (const forbidden of ["password", "token", "email", "authorization"]) {
    assert.equal(Object.hasOwn(parsed, forbidden), false)
  }
})

test("emitMonitoringHeartbeat ecrit une ligne JSON parseable et ne leve pas", () => {
  const lines: string[] = []
  const original = console.log
  console.log = (...args: unknown[]) => {
    lines.push(String(args[0] ?? ""))
  }
  try {
    const record = emitMonitoringHeartbeat(new Date("2026-12-03T23:01:00.000Z"))
    assert.equal(lines.length, 1)
    assert.deepEqual(JSON.parse(lines[0]), record)
    assert.equal(record.event, MONITORING_HEARTBEAT_EVENT)
  } finally {
    console.log = original
  }
})
