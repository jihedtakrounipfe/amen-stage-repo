import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { mapHeaders, parseCsv, parseDate, parseNumber, parseYesNo } from "./import-spec"

describe("import Excel", () => {
  it("reconnaît les en-têtes, même écrits autrement", () => {
    const { mapping, missing } = mapHeaders("articles", ["Réf", "Désignation", "TVA (%)", "Prix de vente HT", "PA HT"])
    assert.equal(mapping.sku, 0)
    assert.equal(mapping.name, 1)
    assert.equal(mapping.vat, 2)
    assert.equal(mapping.sell, 3)
    assert.equal(mapping.cost, 4)
    assert.deepEqual(missing, [])
  })

  it("signale les colonnes obligatoires absentes", () => {
    assert.deepEqual(mapHeaders("stock", ["Référence", "Quantité"]).missing, ["Emplacement"])
  })

  it("lit les montants tunisiens", () => {
    assert.equal(parseNumber("1 234,500"), 1234.5)
    assert.equal(parseNumber("1.234,5"), 1234.5)
    assert.equal(parseNumber("0,650 TND"), 0.65)
    assert.equal(parseNumber("19%"), 19)
    assert.equal(parseNumber(12.5), 12.5)
    assert.equal(parseNumber(""), null)
    assert.equal(parseNumber("abc"), null)
  })

  it("lit les dates", () => {
    assert.equal(parseDate("15/10/2026")?.toISOString().slice(0, 10), "2026-10-15")
    assert.equal(parseDate("2026-11-02")?.toISOString().slice(0, 10), "2026-11-02")
    assert.equal(parseDate(46310)?.toISOString().slice(0, 10), "2026-10-15")
    assert.equal(parseDate("31/02/2026"), null)
  })

  it("lit oui / non", () => {
    assert.equal(parseYesNo("Oui"), true)
    assert.equal(parseYesNo("x"), true)
    assert.equal(parseYesNo("non"), false)
  })

  it("lit un CSV avec point-virgule et guillemets", () => {
    const rows = parseCsv('Référence;Désignation;Prix\n"EAU-15";"Eau ""Safia"" 1,5 L";0,650\n\n')
    assert.deepEqual(rows, [
      ["Référence", "Désignation", "Prix"],
      ["EAU-15", 'Eau "Safia" 1,5 L', "0,650"],
    ])
  })
})
