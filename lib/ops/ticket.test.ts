import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { ascii, d3, escposBytes, pair, ticketLines, type TicketData } from "./ticket"

const data: TicketData = {
  company: { name: "Société Amen", taxId: "1234567/A/A/M/000" },
  title: "FACTURE",
  number: "FA-2026-0001",
  date: "26/11/2026 10:00",
  customer: { name: "Épicerie Ben Salah", taxId: null },
  lines: [{ label: "Eau minérale 1,5 L", qty: "2 ct x6", unitHt: 4500, vatBp: 700, totalHt: 9000, totalTtc: 9630 }],
  vat: [{ rateBp: 700, base: 9000, vat: 630 }],
  ht: 9000,
  vatTotal: 630,
  timbre: 1000,
  total: 10630,
  paid: 5000,
  payments: [{ label: "Espèces", amount: 5000 }],
}

describe("ticket imprimante", () => {
  it("enlève les accents", () => assert.equal(ascii("Épicerie «été» à Sfax"), 'Epicerie "ete" a Sfax'))
  it("écrit les montants avec 3 décimales", () => {
    assert.equal(d3(10630), "10,630")
    assert.equal(d3(1234567), "1 234,567")
  })
  it("aligne libellé et montant sur la largeur", () => assert.equal(pair("Total", "10,630", 32).length, 32))
  it("ne dépasse jamais la largeur du papier", () => {
    for (const width of [32, 48] as const) {
      for (const line of ticketLines(data, width)) assert.ok(line.text.length <= (line.big ? width / 2 : width), line.text)
    }
  })
  it("affiche le reste à payer et le timbre", () => {
    const text = ticketLines(data, 32).map((line) => line.text).join("\n")
    assert.match(text, /Timbre fiscal\s+1,000/)
    assert.match(text, /Reste a payer\s+5,630/)
  })
  it("produit des commandes ESC/POS", () => {
    const bytes = escposBytes(ticketLines(data, 32))
    assert.deepEqual([...bytes.slice(0, 2)], [0x1b, 0x40])
    assert.ok(bytes.every((byte) => byte < 0x80))
  })
})
