import { assertHttpTestDatabase } from "./database-guard"

try {
  const target = assertHttpTestDatabase(process.env.DATABASE_URL)
  console.log(`Cible HTTP acceptee : ${target.user}@${target.host}:${target.port}/${target.database}`)
} catch (error) {
  console.error(error instanceof Error ? error.message : "Configuration HTTP refusee")
  process.exit(1)
}
