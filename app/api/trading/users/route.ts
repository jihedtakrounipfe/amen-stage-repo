import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireStaffApi } from "@/lib/api-authz-server"

export async function GET() {
  try {
    const gate = await requireStaffApi("trading:users:read")
    if ("response" in gate) return gate.response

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

    return NextResponse.json({ users }, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error: any) {
    console.error("Error fetching users:", error)
    return NextResponse.json(
      { error: "Erreur lors de la récupération des utilisateurs" },
      { status: 500 }
    )
  }
}
