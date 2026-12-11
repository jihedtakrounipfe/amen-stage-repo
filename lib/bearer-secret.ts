import { createHmac, timingSafeEqual } from "node:crypto"

export const BEARER_SECRET_MIN_LENGTH = 24

export type BearerVerdict = "absent" | "accepted" | "rejected"

function digest(value: string): Buffer {
  return createHmac("sha256", "bearer-compare").update(value).digest()
}

export function bearerSecretsMatch(presented: string, expected: string): boolean {
  return timingSafeEqual(digest(presented), digest(expected))
}

export function bearerAuthorization(
  header: string | null | undefined,
  secret: string | undefined,
  minimum = BEARER_SECRET_MIN_LENGTH
): BearerVerdict {
  const presented = header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : ""
  if (!presented) return "absent"
  if (typeof secret !== "string" || secret.length < minimum) return "rejected"
  return bearerSecretsMatch(presented, secret) ? "accepted" : "rejected"
}

export function requireBearer(
  header: string | null | undefined,
  secret: string | undefined,
  minimum = BEARER_SECRET_MIN_LENGTH
): "accepted" | "rejected" {
  return bearerAuthorization(header, secret, minimum) === "accepted" ? "accepted" : "rejected"
}
