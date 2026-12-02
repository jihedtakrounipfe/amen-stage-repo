import { prisma } from "@/lib/prisma"

/**
 * Vérifie si une opération (Dossier ou Sale) est terminée
 */
export async function isOperationCompleted(operationId: string): Promise<{
  completed: boolean
  type: "dossier" | "sale" | null
  status: string
}> {
  try {
    // Vérifier si c'est un dossier
    const dossier = await prisma.dossier.findUnique({
      where: { id: operationId },
      select: { status: true },
    })

    if (dossier) {
      // Pour un dossier, le statut "LIVRE" signifie que l'opération est terminée
      return {
        completed: dossier.status === "LIVRE",
        type: "dossier",
        status: dossier.status,
      }
    }

    // Vérifier si c'est une vente
    const sale = await prisma.sale.findUnique({
      where: { id: operationId },
      select: { status: true },
    })

    if (sale) {
      // Pour une vente, les statuts "DELIVERED" ou "COMPLETED" signifient que l'opération est terminée
      const completedStatuses = ["DELIVERED", "COMPLETED", "LIVRE"]
      return {
        completed: completedStatuses.includes(sale.status.toUpperCase()),
        type: "sale",
        status: sale.status,
      }
    }

    return {
      completed: false,
      type: null,
      status: "",
    }
  } catch (error) {
    console.error("Error checking operation status:", error)
    return {
      completed: false,
      type: null,
      status: "",
    }
  }
}

/**
 * Récupère l'opération active (non terminée) d'un client
 */
export async function getActiveClientOperation(clientId: string): Promise<{
  operationId: string | null
  type: "dossier" | "sale" | null
}> {
  try {
    // Chercher d'abord un dossier actif
    const activeDossier = await prisma.dossier.findFirst({
      where: {
        userId: clientId,
        businessUnit: "AMEN",
        status: { not: "LIVRE" }, // Exclure les dossiers terminés
      },
      orderBy: { updatedAt: "desc" },
      select: { id: true },
    })

    if (activeDossier) {
      return {
        operationId: activeDossier.id,
        type: "dossier",
      }
    }

    // Chercher une vente active
    const activeSale = await prisma.sale.findFirst({
      where: {
        clientId,
        status: {
          notIn: ["DELIVERED", "COMPLETED", "LIVRE"],
        },
      },
      orderBy: { updatedAt: "desc" },
      select: { id: true },
    })

    if (activeSale) {
      return {
        operationId: activeSale.id,
        type: "sale",
      }
    }

    return {
      operationId: null,
      type: null,
    }
  } catch (error) {
    console.error("Error getting active client operation:", error)
    return {
      operationId: null,
      type: null,
    }
  }
}
