import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { GOVERNORATES, delegationsOf, matchGovernorate, partyMatches } from "./tunisia"
import { elapsedDays, goalPace, goalRange } from "./objectives"

describe("découpage de la Tunisie", () => {
  it("compte 24 gouvernorats", () => {
    assert.equal(GOVERNORATES.length, 24)
  })

  it("retrouve un gouvernorat saisi sans accent ni majuscule", () => {
    assert.equal(matchGovernorate("beja"), "Béja")
    assert.equal(matchGovernorate("kef"), "Le Kef")
    assert.equal(matchGovernorate("SIDI BOUZID"), "Sidi Bouzid")
    assert.equal(matchGovernorate("Paris"), null)
  })

  it("ajoute les délégations déjà saisies sans doublon", () => {
    const list = delegationsOf("Tozeur", ["nefta", "Chebika"])
    assert.ok(list.includes("Nefta"))
    assert.ok(list.includes("Chebika"))
    assert.equal(list.filter((name) => name.toLowerCase() === "nefta").length, 1)
  })
})

describe("recherche d'un client", () => {
  const client = {
    name: "Épicerie Ben Salah",
    nickname: "Hamma",
    firstName: "Mohamed",
    lastName: "Ben Salah",
    taxId: "1234567/A/M/000",
    cin: "08765432",
    phone: "98 123 456",
    delegation: "Nefta",
  }

  it("trouve par nom sans accent, surnom, délégation", () => {
    assert.ok(partyMatches(client, "epicerie"))
    assert.ok(partyMatches(client, "hamma nefta"))
    assert.ok(!partyMatches(client, "hamma tozeur"))
  })

  it("trouve par téléphone, CIN ou matricule, même avec des espaces", () => {
    assert.ok(partyMatches(client, "98123456"))
    assert.ok(partyMatches(client, "0876"))
    assert.ok(partyMatches(client, "1234567"))
  })
})

describe("rythme des objectifs", () => {
  it("calcule les bornes d'un mois et d'une année (heure de Tunis)", () => {
    const month = goalRange("2026-02")
    assert.equal(month.totalDays, 28)
    assert.equal(month.from.toISOString(), "2026-01-31T23:00:00.000Z")
    assert.equal(goalRange("2028").totalDays, 366)
  })

  it("compte le jour en cours", () => {
    const range = goalRange("2026-11")
    assert.equal(elapsedDays(range, new Date("2026-11-10T10:00:00Z")), 10)
    assert.equal(elapsedDays(range, new Date("2026-10-10T10:00:00Z")), 0)
    assert.equal(elapsedDays(range, new Date("2026-12-05T10:00:00Z")), 30)
  })

  it("donne ce qu'il faut faire par jour restant", () => {
    const pace = goalPace(30_000, 8_000, 10, 30)
    assert.equal(pace.expected, 10_000)
    assert.equal(pace.lead, -2_000)
    assert.equal(pace.daysLeft, 21)
    assert.equal(pace.perDayNeeded, Math.ceil(22_000 / 21))
    assert.equal(pace.behind, true)
    assert.equal(pace.projected, 24_000)
  })

  it("marque atteint et n'exige plus rien", () => {
    const pace = goalPace(100, 120, 20, 30)
    assert.equal(pace.done, true)
    assert.equal(pace.perDayNeeded, 0)
    assert.equal(goalPace(100, 50, 30, 30, true).daysLeft, 0)
  })
})
