export type StaffRole = "ADMIN" | "AGENT"

export type AuthRead =
  | { state: "ok"; role?: string | null }
  | { state: "missing" }
  | { state: "error" }

export type StaffDecision = "allow" | "login" | "unauthorized"

const STAFF_ROLES: StaffRole[] = ["ADMIN", "AGENT"]

export function staffPageDecision(read: AuthRead): StaffDecision {
  if (read.state !== "ok") return "login"
  return STAFF_ROLES.includes(read.role as StaffRole) ? "allow" : "unauthorized"
}

export function classifyJwtAttempts(
  attempts: Array<"token" | "empty" | "throw">
): "ok" | "missing" | "error" {
  if (attempts.includes("token")) return "ok"
  if (attempts.length > 0 && attempts.every((attempt) => attempt === "throw")) return "error"
  return "missing"
}
