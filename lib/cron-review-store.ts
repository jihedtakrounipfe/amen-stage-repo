import { prisma } from "@/lib/prisma"
import { BRAIN_TITLES } from "@/lib/ops/brain"
import { REVIEW_STALE_MS, reviewState, type ReviewStore } from "@/lib/cron-review"

export function prismaReviewStore(): ReviewStore {
  return {
    async find(question) {
      const rows = await prisma.opsAiReport.findMany({
        where: { kind: "ALERTES", question },
        select: { id: true, createdAt: true, engine: true },
      })
      return rows.map((row) => ({
        id: row.id,
        createdAt: row.createdAt,
        state: reviewState(row.engine),
      }))
    },
    async start(question) {
      const row = await prisma.opsAiReport.create({
        data: {
          kind: "ALERTES",
          title: BRAIN_TITLES.ALERTES,
          question,
          payload: { etat: "en-cours" },
          engine: "en-cours",
          createdByUserId: "system",
        },
        select: { id: true },
      })
      return { id: row.id }
    },
    async claim(id, now) {
      const staleBefore = new Date(now.getTime() - REVIEW_STALE_MS)
      const stale = await prisma.opsAiReport.updateMany({
        where: { id, kind: "ALERTES", engine: "en-cours", createdAt: { lt: staleBefore } },
        data: { createdAt: now },
      })
      if (stale.count > 0) return true
      const failed = await prisma.opsAiReport.updateMany({
        where: { id, kind: "ALERTES", engine: "echec" },
        data: { engine: "en-cours", createdAt: now },
      })
      return failed.count > 0
    },
    async fail(id) {
      await prisma.opsAiReport.updateMany({
        where: { id, kind: "ALERTES" },
        data: { engine: "echec", payload: { etat: "echec" } },
      })
    },
    async abandon(id) {
      await prisma.opsAiReport.deleteMany({ where: { id, kind: "ALERTES", engine: "en-cours" } })
    },
  }
}
