import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { can } from "@/lib/rbac"
import { apiAccessDecision, apiDecisionMessage, apiDecisionStatus, type ApiSessionUser } from "@/lib/api-authz"
import { logSecurityEvent } from "@/lib/security-events"

export type ApiGate =
  | { ok: true; user: ApiSessionUser & { id: string } }
  | { ok: false; response: NextResponse }

function denyStaffApi(denied: Exclude<ReturnType<typeof apiAccessDecision>, "allow">, user: ApiSessionUser | null, permission?: string): ApiGate {
  const status = apiDecisionStatus(denied)
  logSecurityEvent({
    event: "authz.denied",
    outcome: "denied",
    reason: permission ? `staff_api_${denied}:${permission}` : `staff_api_${denied}`,
    userId: user?.id,
    role: user?.role,
    status,
  })
  return { ok: false, response: NextResponse.json({ error: apiDecisionMessage(denied) }, { status }) }
}

/**
 * Session + statut équipe (ADMIN/AGENT) + permission fine éventuelle.
 * Répond 401/403 en JSON au lieu de laisser `redirect()` devenir une erreur 500.
 */
export async function requireStaffApi(permission?: string): Promise<ApiGate> {
  const session = await auth()
  const user = session?.user?.id ? { id: session.user.id, role: String(session.user.role ?? "") } : null
  const first = apiAccessDecision({ user, staffOnly: true })
  if (first !== "allow" || !user) {
    const denied = first === "allow" ? "unauthenticated" : first
    return denyStaffApi(denied, user)
  }
  if (permission) {
    const decision = apiAccessDecision({ user, staffOnly: true, permitted: await can(user.id, permission) })
    if (decision !== "allow") {
      return denyStaffApi(decision, user, permission)
    }
  }
  return { ok: true, user }
}
