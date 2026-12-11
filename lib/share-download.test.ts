import assert from "node:assert/strict"
import test from "node:test"
import { decideShareDownload, shareContentDisposition, shareDownloadConsumesQuota, type ShareDownloadAccess } from "./share-download"

const now = new Date("2026-12-02T12:00:00.000Z")

function access(overrides: Partial<ShareDownloadAccess> = {}): ShareDownloadAccess {
  return {
    found: true,
    isPublic: true,
    hasPassword: false,
    unlocked: false,
    expiresAt: null,
    downloadLimit: null,
    downloadCount: 0,
    hasFile: true,
    ...overrides,
  }
}

test("un partage public ouvert autorise le telechargement sans session", () => {
  assert.equal(decideShareDownload(access(), now), "allow")
})

test("un lien absent, prive, sans fichier, protege, expire ou epuise est refuse", () => {
  assert.equal(decideShareDownload(access({ found: false }), now), "deny")
  assert.equal(decideShareDownload(access({ isPublic: false }), now), "deny")
  assert.equal(decideShareDownload(access({ hasFile: false }), now), "deny")
  assert.equal(decideShareDownload(access({ hasPassword: true, unlocked: false }), now), "deny")
  assert.equal(decideShareDownload(access({ hasPassword: true, unlocked: true }), now), "allow")
  assert.equal(decideShareDownload(access({ expiresAt: now }), now), "deny")
  assert.equal(decideShareDownload(access({ downloadLimit: 2, downloadCount: 2 }), now), "deny")
  assert.equal(decideShareDownload(access({ downloadLimit: 2, downloadCount: 1 }), now), "allow")
})

test("seul le telechargement explicite consomme le quota", () => {
  assert.equal(shareDownloadConsumesQuota("POST"), true)
  assert.equal(shareDownloadConsumesQuota("GET"), false)
  assert.match(shareContentDisposition('contrat".pdf', "GET"), /^inline;/)
  assert.match(shareContentDisposition("contrat.pdf", "POST"), /^attachment;/)
  assert.equal(shareContentDisposition("contrat.pdf", "POST").includes('"'), true)
  assert.equal(shareContentDisposition('mauvais"\nfichier', "POST").includes("\n"), false)
})
