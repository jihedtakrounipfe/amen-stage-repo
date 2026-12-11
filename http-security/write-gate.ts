import { assertDisposableTarget, LIVE_MYSQL_ENABLED } from "./connection-gate"

/**
 * Droit d'ecriture reserve aux tests HTTP.
 * Il reste ferme tant que l'appelant ne le demande pas explicitement.
 * LIVE_MYSQL_ENABLED ne l'ouvre pas.
 */
export function httpWritesEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.HTTP_TEST_WRITES === "1"
}

export function assertHttpWrite(
  raw: string | undefined,
  env: Record<string, string | undefined> = process.env,
) {
  if (LIVE_MYSQL_ENABLED !== false) {
    throw new Error("Le garde de cycle de vie ne doit pas etre ouvert.")
  }
  if (!httpWritesEnabled(env)) {
    throw new Error("Ecriture HTTP desactivee.")
  }
  return assertDisposableTarget(raw)
}
