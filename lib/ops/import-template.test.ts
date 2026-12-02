import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { IMPORT_KINDS, IMPORT_SPECS, mapHeaders } from "./import-spec"
import { readSheet, templateWorkbook } from "./import-run"

describe("modèle Excel", () => {
  for (const kind of IMPORT_KINDS) {
    it(`le modèle ${kind} se relit sans colonne manquante`, async () => {
      const buffer = await templateWorkbook(kind)
      const file = new File([new Uint8Array(buffer as ArrayBuffer)], `modele-${kind}.xlsx`)
      const rows = await readSheet(file)
      assert.equal(rows.length, 2)
      const { mapping, missing } = mapHeaders(kind, rows[0].map(String))
      assert.deepEqual(missing, [])
      assert.equal(Object.keys(mapping).length, IMPORT_SPECS[kind].columns.length)
    })
  }
})
