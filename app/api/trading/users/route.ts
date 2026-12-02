import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getSessionUser, requirePermission } from "@/lib/rbac"

export async function GET() {
  try {
    await requirePermission("trading:users:read")
    const user = await getSessionUser()

    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
      },
      orderBy: {
        email: "asc",
      },
    })

    return NextResponse.json({ users })
  } catch (error: any) {
    console.error("Error fetching users:", error)
    return NextResponse.json(
      { error: error.message || "Erreur lors de la récupération des utilisateurs" },
      { status: 500 }
    )
  }
}



