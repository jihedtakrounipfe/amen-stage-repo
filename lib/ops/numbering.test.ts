import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { Prisma } from "@prisma/client"
import { nextInSeries, withNumberRetry } from "./numbering"

describe("numerotation", () => {
  it("prend le numero suivant du plus grand existant", () => {
    assert.equal(nextInSeries(null, "BS-2026-"), "BS-2026-0001")
    assert.equal(nextInSeries("BS-2026-0041", "BS-2026-"), "BS-2026-0042")
    assert.equal(nextInSeries("AC-2026-9999", "AC-2026-"), "AC-2026-10000")
  })

  it("recommence quand le numero est deja pris", async () => {
    let calls = 0
    const result = await withNumberRetry(async () => {
      calls += 1
      if (calls < 3) throw new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "5", meta: { target: "ops_documents_number_key" } })
      return "ok"
    })
    assert.equal(result, "ok")
    assert.equal(calls, 3)
  })

  it("ne recommence pas pour une autre erreur", async () => {
    let calls = 0
    await assert.rejects(
      withNumberRetry(async () => {
        calls += 1
        throw new Error("Stock insuffisant")
      }),
    )
    assert.equal(calls, 1)
  })
})
