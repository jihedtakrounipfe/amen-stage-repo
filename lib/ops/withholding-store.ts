import { prisma } from "@/lib/prisma"
import { DEFAULT_WITHHOLDING_RULES, type WithholdingRule } from "@/lib/ops/withholding"

/**
 * Barème de retenue à la source. Créé avec les valeurs par défaut au premier usage ;
 * tant que la table n'existe pas en base, les valeurs par défaut sont utilisées.
 */
export async function loadWithholdingRules(): Promise<WithholdingRule[]> {
  try {
    let rows = await prisma.opsWithholdingRule.findMany({ orderBy: [{ sort: "asc" }, { code: "asc" }] })
    if (!rows.length) {
      await prisma.opsWithholdingRule.createMany({ data: DEFAULT_WITHHOLDING_RULES.map((rule) => ({ ...rule, sort: rule.sort ?? 0 })), skipDuplicates: true })
      rows = await prisma.opsWithholdingRule.findMany({ orderBy: [{ sort: "asc" }, { code: "asc" }] })
    }
    return rows
  } catch {
    return DEFAULT_WITHHOLDING_RULES
  }
}

export function findRule(rules: WithholdingRule[], code: string | null | undefined, scope: "ACHAT" | "VENTE" = "ACHAT") {
  return rules.find((rule) => rule.code === code && rule.scope === scope) ?? rules.find((rule) => rule.scope === scope && rule.code === (scope === "VENTE" ? "VENTE" : "MARCHANDISES"))
}
