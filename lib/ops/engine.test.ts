import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { formatTnd, tndToMillimes } from "./money"
import { amountDue, paymentStatus, priceSale } from "./tax"
import { consumeLocalStock, nextAverageCost, reserveWeb, sellFromLocation, transferToVan, webAvailable } from "./stock"
import { landPurchase } from "./landed"
import { applyDeal, rebateValue } from "./supplier-deals"
import { annualComplement, monthlyBonus, teamBonus } from "./bonus"
import { DEFAULT_BONUS, DEFAULT_PAYROLL } from "./config"
import { draftPayslip } from "./payroll"
import { isOverdue, objectivePace } from "./objectives"
import { payslipJournal, saleJournal } from "./journal"
import { canSeeCustomer, canSeeNetMargin } from "./access"

describe("argent et facture", () => {
  it("arrondit au millime", () => {
    assert.equal(tndToMillimes(1.2346), 1235)
    assert.equal(formatTnd(1234567), "1 234,567 TND")
  })

  it("calcule TVA par produit et timbre hors TVA", () => {
    const totals = priceSale(
      [
        { qty: 2, unitHtMillimes: 10_000, vatBp: 1900, costMillimes: 6_000 },
        { qty: 1, unitHtMillimes: 5_000, vatBp: 700, costMillimes: 4_000 },
      ],
      1000,
      true,
    )
    assert.equal(totals.htMillimes, 25_000)
    assert.equal(totals.vatMillimes, 3_800 + 350)
    assert.equal(totals.timbreMillimes, 1000)
    assert.equal(totals.totalMillimes, 25_000 + 4_150 + 1000)
    assert.equal(totals.grossMarginMillimes, 25_000 - 16_000)
    assert.equal(paymentStatus(totals.totalMillimes, 10_000), "PARTIAL")
    assert.equal(amountDue(totals.totalMillimes, totals.totalMillimes), 0)
  })
})

describe("stock", () => {
  it("réserve la voiture et laisse le dépôt disponible pour le site", () => {
    const moved = transferToVan({ onHand: 10, reserved: 2 }, { onHand: 0, reserved: 0 }, 4)
    assert.equal(webAvailable(moved.depot), 4)
    assert.equal(moved.van.onHand, 4)
    assert.throws(() => sellFromLocation(moved.van, 5))
    const sold = sellFromLocation(moved.van, 3)
    assert.equal(sold.onHand, 1)
  })

  it("réserve le site uniquement sur le dépôt", () => {
    const reserved = reserveWeb({ onHand: 5, reserved: 1 }, 3)
    assert.equal(webAvailable(reserved), 1)
    assert.equal(nextAverageCost(4, 1000, 2, 4000), 1333)
    const left = consumeLocalStock(
      [{ productId: "p", locationId: "van", onHand: 3, reserved: 0 }],
      "van",
      [{ productId: "p", qty: 2 }],
    )
    assert.equal(left[0].onHand, 1)
    assert.throws(() => consumeLocalStock(left, "van", [{ productId: "p", qty: 2 }]))
  })
})

describe("import et accords", () => {
  it("convertit la devise et répartit les frais", () => {
    const landed = landPurchase(
      [
        { qty: 10, unitForeignMilli: 2_000 },
        { qty: 10, unitForeignMilli: 2_000 },
      ],
      3100,
      1000,
    )
    assert.equal(landed.goodsMillimes, 124_000)
    assert.equal(landed.landedMillimes, 125_000)
    assert.equal(landed.lines[0].feeMillimes + landed.lines[1].feeMillimes, 1000)
  })

  it("donne gratuité et ristourne au palier atteint", () => {
    const deal = applyDeal(120, [
      { minQty: 50, freeQty: 2, rebateBp: 0 },
      { minQty: 100, freeQty: 5, rebateBp: 300 },
    ])
    assert.deepEqual(deal, { freeQty: 5, rebateBp: 300 })
    assert.equal(rebateValue(100_000, 300), 3_000)
  })
})

describe("vanne et paie", () => {
  it("prime par palier, plafonnée, jamais négative", () => {
    const high = monthlyBonus([{ collectedMarginMillimes: 80_000, marginBp: 4000 }], DEFAULT_BONUS)
    assert.equal(high.pointsX10, 160)
    assert.equal(high.amountMillimes, 0)

    const mid = monthlyBonus([{ collectedMarginMillimes: 500_000, marginBp: 2500 }], DEFAULT_BONUS)
    assert.equal(mid.pointsX10, 750)
    assert.equal(mid.amountMillimes, 0)

    const strong = monthlyBonus([{ collectedMarginMillimes: 2_000_000, marginBp: 4000 }], DEFAULT_BONUS)
    assert.ok(strong.amountMillimes > 0)
    assert.ok(strong.amountMillimes <= DEFAULT_BONUS.monthlyCapMillimes)

    const returned = monthlyBonus(
      [{ collectedMarginMillimes: -50_000, marginBp: 4000 }],
      DEFAULT_BONUS,
      0,
    )
    assert.equal(returned.amountMillimes, 0)
    assert.ok(returned.nextCarryPointsX10 <= 0)
  })

  it("complément annuel et prime d'équipe", () => {
    assert.equal(annualComplement(50_000, 400_000, DEFAULT_BONUS), 800_000)
    assert.equal(annualComplement(1000, 0, DEFAULT_BONUS), 0)
    assert.equal(teamBonus(500_000, 200_000, 9500, DEFAULT_BONUS), 6_000)
    assert.equal(teamBonus(500_000, 200_000, 5000, DEFAULT_BONUS), 0)
  })

  it("bulletin équilibré CNSS et IRPP", () => {
    const slip = draftPayslip(1_200_000, 80_000, DEFAULT_PAYROLL)
    assert.equal(slip.netMillimes, slip.grossMillimes - slip.cnssEmployeeMillimes - slip.irppMillimes)
    assert.ok(slip.irppMillimes > 0)
    payslipJournal({
      grossMillimes: slip.grossMillimes,
      employerMillimes: slip.employerMillimes,
      cnssEmployeeMillimes: slip.cnssEmployeeMillimes,
      cnssEmployerMillimes: slip.cnssEmployerMillimes,
      irppMillimes: slip.irppMillimes,
      netMillimes: slip.netMillimes,
    })
  })
})

describe("pilotage", () => {
  it("signale un objectif en retard de rythme et une échéance impayée", () => {
    const pace = objectivePace(100_000, 10_000, 20, 30)
    assert.equal(pace.behind, true)
    assert.equal(
      isOverdue(new Date("2020-01-01"), 0, 1000, new Date("2026-01-01")),
      true,
    )
  })

  it("ouvre les clients de la zone sans montrer la marge nette", () => {
    assert.equal(
      canSeeCustomer({
        seeAll: false,
        sellerUserId: "a",
        customerSellerUserId: "b",
        customerZoneId: "tunis",
        zoneIds: ["tunis"],
      }),
      true,
    )
    assert.equal(canSeeNetMargin(["amen:ops:sell"]), false)
    assert.equal(canSeeNetMargin(["amen:ops:finance"]), true)
  })

  it("équilibre une vente partiellement encaissée", () => {
    const totals = priceSale([{ qty: 1, unitHtMillimes: 10_000, vatBp: 1900, costMillimes: 4_000 }], 1000, true)
    saleJournal({
      activity: "GROS",
      htMillimes: totals.htMillimes,
      vatMillimes: totals.vatMillimes,
      timbreMillimes: totals.timbreMillimes,
      totalMillimes: totals.totalMillimes,
      paidMillimes: 5_000,
      paidByBank: false,
    })
  })
})

describe("vente au règlement mixte", () => {
  it("sépare caisse, banque et retenue subie, le reste au client", () => {
    const lines = saleJournal({
      activity: "GROS",
      htMillimes: 1_000_000,
      vatMillimes: 190_000,
      timbreMillimes: 1_000,
      totalMillimes: 1_191_000,
      paidMillimes: 911_000,
      paidByBank: true,
      bankMillimes: 500_000,
      withheldMillimes: 11_000,
    })
    const by = (label: string) => lines.find((line) => line.label === label)
    assert.equal(by("Retenue à la source subie")?.debitMillimes, 11_000)
    assert.equal(by("Encaissement (virement)")?.debitMillimes, 500_000)
    assert.equal(by("Encaissement")?.debitMillimes, 400_000)
    assert.equal(by("Client")?.debitMillimes, 280_000)
  })
})
