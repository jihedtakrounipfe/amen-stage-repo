import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { cleanInvoice, matchProduct, matchSupplier, nameScore, netUnitMillimes, prefillLines, vatBpOf } from "./invoice-scan"

const products = [
  { id: "p1", name: "Eau minérale Safia 1,5 L", sku: "SAF15", barcode: "6191234567890", unitBarcode: "6191234567883", unitsPerCarton: 6, vatBp: 700 },
  { id: "p2", name: "Lait demi-écrémé Délice 1 L", sku: "DEL1", barcode: null, unitBarcode: null, unitsPerCarton: 12, vatBp: 700 },
]

describe("lecture de facture d'achat", () => {
  it("reconnaît les taux de TVA tunisiens", () => {
    assert.equal(vatBpOf(19), 1900)
    assert.equal(vatBpOf(0.07), 700)
    assert.equal(vatBpOf(12), null)
  })
  it("calcule le prix net de remise en millimes", () => {
    assert.equal(netUnitMillimes({ qty: 10, unitPriceHt: 2.5, discountPercent: 10, lineTotalHt: 0 }), 2250)
    assert.equal(netUnitMillimes({ qty: 4, unitPriceHt: 0, discountPercent: 0, lineTotalHt: 10.5 }), 2625)
  })
  it("rapproche par code-barres pièce, référence puis désignation", () => {
    assert.equal(matchProduct({ designation: "", reference: "", barcode: "6191234567883" }, products)?.byUnitBarcode, true)
    assert.equal(matchProduct({ designation: "x", reference: "del1", barcode: "" }, products)?.product.id, "p2")
    assert.equal(matchProduct({ designation: "SAFIA EAU MINERALE 1,5L", reference: "", barcode: "" }, products)?.product.id, "p1")
    assert.equal(matchProduct({ designation: "Biscuit chocolat", reference: "", barcode: "" }, products), null)
  })
  it("retrouve le fournisseur par matricule fiscal", () => {
    const suppliers = [{ id: "s1", name: "Société Alpha", taxId: "1234567/A/A/M/000" }]
    assert.equal(matchSupplier({ supplierName: "", supplierTaxId: "1234567AAM000" }, suppliers)?.id, "s1")
    assert.ok(nameScore("STE ALPHA DISTRIBUTION", "Société Alpha") > 0)
  })
  it("prépare les lignes avec 3 décimales et l'unité", () => {
    const scan = cleanInvoice({ lines: [{ designation: "Lait demi-écrémé Délice 1 L", reference: "", barcode: "", qty: 24, unit: "PIECE", unitPriceHt: "1,350", discountPercent: 0, vatRate: 7, lineTotalHt: 32.4 }] })
    const [line] = prefillLines(scan, products)
    assert.equal(line.productId, "p2")
    assert.equal(line.unit, "1.350")
    assert.equal(line.pack, "UNIT")
    assert.equal(line.vatBp, 700)
  })
})

import { supplierKeyOf } from "./invoice-scan"

describe("codes fournisseurs", () => {
  it("prend le code du fournisseur, sinon le libellé normalisé", () => {
    assert.equal(supplierKeyOf({ reference: "EVY 0142", designation: "x" }), "ref:evy0142")
    assert.equal(supplierKeyOf({ reference: "", designation: "DURU Summer-Breeze 90g" }), "lib:duru summer breeze 90g")
  })
  it("reconnaît à coup sûr un article appris chez ce fournisseur", () => {
    const scan = cleanInvoice({ lines: [{ designation: "Article inconnu chez nous", reference: "EVY-77", barcode: "", qty: 5, unit: "", unitPriceHt: 10, discountPercent: 5, vatRate: 19, lineTotalHt: 47.5 }] })
    const [line] = prefillLines(scan, products, new Map([["ref:evy77", "p2"]]))
    assert.equal(line.productId, "p2")
    assert.equal(line.sure, true)
    assert.equal(line.unit, "10.000")
    assert.equal(line.discount, "5")
  })
})

import { cleanProductName, guessActivity, guessPerCarton } from "./invoice-scan"

describe("déduire depuis la désignation", () => {
  it("trouve les pièces par carton", () => {
    assert.equal(guessPerCarton("DURU SUMMER BREEZE 24X90G"), 24)
    assert.equal(guessPerCarton("Eau 6x1,5L"), 6)
    assert.equal(guessPerCarton("CRT 12 BISCUIT"), 12)
    assert.equal(guessPerCarton("Savon (48)"), 48)
    assert.equal(guessPerCarton("Shampooing 400ML"), 0)
    assert.equal(guessPerCarton("Sucre 1KG"), 0)
  })
  it("devine l'activité et nettoie le nom", () => {
    assert.equal(guessActivity("ARKO GEL RASAGE"), "GROS_AUTRES")
    assert.equal(guessActivity("BISCUIT CHOCOLAT"), "GROS")
    assert.equal(cleanProductName("DURU  SUMMER BREEZE 24X90G"), "Duru Summer Breeze 24x90g")
  })
})
