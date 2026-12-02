import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { OPS_PERMISSIONS, OPS_ROLE_TEMPLATES } from "./permission-catalog"
import { canOpenPage, homeFor, OPS_PAGES, pageOf } from "./pages"
import type { OpsContext } from "./context"

const known = new Set(OPS_PERMISSIONS.map((item) => item.key))

function ctxOf(keys: string[], extra: Partial<OpsContext> = {}): OpsContext {
  const has = (key: string) => keys.includes(key)
  return {
    userId: "u", name: "Test", role: "AGENT", keys, denied: [], seeAllClients: has("amen:ops:clients"), categories: [], seeNet: false,
    canSell: has("amen:ops:sell"), canStock: has("amen:ops:stock"), canFinance: has("amen:ops:finance"), canHr: has("amen:ops:hr"), canSettings: has("amen:ops:settings"),
    canPurchases: has("amen:ops:purchases"), canCash: has("amen:ops:cash"), canInsights: has("amen:ops:insights"), canObjectives: has("amen:ops:objectives"),
    canValidateBonus: false, canUsers: has("amen:ops:users"), canDelivery: has("amen:ops:sell-delivery"), canInvoice: has("amen:ops:sell-invoice"), canCredit: false, canCheck: false,
    canTransfer: false, canShop: has("amen:ops:shop"), canEditPrice: false, canSeeCosts: has("amen:ops:costs"), canSeeMargins: has("amen:ops:margins"), canSeeNet: false,
    seeAllStock: false, canVanLoad: has("amen:ops:stock") || has("amen:ops:van-load"), canSellWithoutTour: has("amen:ops:sell-no-tour"), canInventory: has("amen:ops:inventory"), canInventoryAdjust: has("amen:ops:inventory-adjust"), locationIds: [], zoneIds: [], activities: [], canCustomerEdit: false, canTicket: false, canCustomerCredit: false, canCancel: false, canExport: false,
    canPlanning: has("amen:ops:planning"), canAudit: has("amen:ops:audit"), canPartnership: false,
    ...extra,
  }
}

describe("droits des pages", () => {
  it("chaque clé des modèles de rôle existe dans le catalogue", () => {
    for (const [name, template] of Object.entries(OPS_ROLE_TEMPLATES)) {
      for (const key of template.keys) assert.ok(known.has(key), `${name} : clé inconnue ${key}`)
    }
  })

  it("chaque page a son droit dans le catalogue", () => {
    for (const page of OPS_PAGES) assert.ok(known.has(page.key), page.key)
  })

  it("un vendeur ambulant ne voit que ses pages", () => {
    const seller = ctxOf(OPS_ROLE_TEMPLATES["vendeur-ambulant"].keys)
    for (const path of ["/jour", "/terrain", "/tournees", "/clients"]) assert.ok(canOpenPage(seller, path), path)
    // Le chargement de la voiture est fait par le magasin.
    for (const path of ["/sortie", "/", "/compta", "/achats", "/stock", "/rh", "/utilisateurs", "/reglages", "/tresorerie", "/ventes", "/indicateurs", "/conseiller", "/fiscal", "/ventes/nouvelle"]) {
      assert.equal(canOpenPage(seller, path), false, path)
    }
    // Ses impressions et son compte restent ouverts.
    assert.ok(canOpenPage(seller, "/ventes/abc/print"))
    assert.ok(canOpenPage(seller, "/compte"))
    assert.equal(homeFor(seller), "/jour")
    assert.equal(seller.canSeeCosts || seller.canSeeMargins, false)
    assert.equal(seller.canVanLoad, false)
    assert.equal(seller.canSellWithoutTour, false)
  })

  it("avec le droit « Charger sa voiture », le vendeur ouvre le chargement", () => {
    const seller = ctxOf([...OPS_ROLE_TEMPLATES["vendeur-ambulant"].keys, "amen:ops:van-load", "amen:ops:page-loading"])
    assert.ok(canOpenPage(seller, "/sortie"))
  })

  it("le magasinier charge les voitures", () => {
    const storekeeper = ctxOf(OPS_ROLE_TEMPLATES.magasinier.keys)
    assert.ok(canOpenPage(storekeeper, "/sortie"))
  })

  it("le droit de page ne suffit pas sans le minimum métier", () => {
    const ctx = ctxOf(["amen:ops:access", "amen:ops:page-shop"])
    assert.equal(canOpenPage(ctx, "/caisse"), false)
  })

  it("un retrait l'emporte, même pour la Direction", () => {
    const boss = ctxOf([], { role: "ADMIN", canFinance: true, denied: ["amen:ops:page-accounting"] })
    assert.equal(canOpenPage(boss, "/compta"), false)
    assert.ok(canOpenPage(boss, "/"))
  })

  it("la page la plus précise l'emporte", () => {
    assert.equal(pageOf("/ventes/nouvelle")?.key, "amen:ops:page-office-sale")
    assert.equal(pageOf("/ventes")?.key, "amen:ops:page-sales")
    assert.equal(pageOf("/sortie/abc/print")?.key, "amen:ops:page-loading")
  })
})
