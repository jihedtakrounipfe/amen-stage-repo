import fs from "node:fs"
import { parseDatabaseTarget } from "../lib/catalog-import/local-database"
import { executeTritonisMotorsImport } from "../lib/catalog-import/tritonis-motors/execute"
import { validateTritonisMotorsExport } from "../lib/catalog-import/tritonis-motors/validate"

function fileArg() {
  const index = process.argv.indexOf("--file")
  return index >= 0 ? process.argv[index + 1] : ""
}

function redact(error: unknown) {
  return String(error instanceof Error ? error.message : error).replace(/mysql:\/\/\S+/g, "mysql://***")
}

async function main() {
  const file = fileArg()
  if (!file) {
    console.error("Usage : npx tsx scripts/import-tritonis-motors.ts --file export.json [--confirm]")
    process.exit(1)
  }
  const confirm = process.argv.includes("--confirm")
  const input = JSON.parse(fs.readFileSync(file, "utf8"))
  const result = validateTritonisMotorsExport(input)
  console.log("Mode : " + (confirm ? "ecriture locale" : "simulation"))
  console.log("Ordre :")
  for (const step of result.order) console.log("  " + step)
  console.log(`Volumes : vehicules ${result.counts.vehicles} (neuf ${result.counts.neuf}, occasion ${result.counts.occasion}), articles ${result.counts.articles}, temoignages ${result.counts.testimonials}`)
  if (!result.ok) {
    for (const error of result.errors.slice(0, 20)) console.error(`${error.path} [${error.code}] ${error.message}`)
    process.exit(1)
  }
  if (!confirm) {
    console.log("Aucune ecriture. Ajouter --confirm pour importer dans la base locale fyp_engineering.")
    return
  }
  const target = parseDatabaseTarget(process.env.DATABASE_URL)
  console.log(`Cible acceptee : ${target.user}@${target.host}:${target.port}/${target.database}`)
  const { PrismaClient } = await import("@prisma/client")
  const prisma = new PrismaClient()
  try {
    const written = await executeTritonisMotorsImport(prisma, input)
    console.log(`Crees : vehicules ${written.created.vehicles}, articles ${written.created.articles}, temoignages ${written.created.testimonials}`)
    console.log(`Deja presents, laisses inchanges : vehicules ${written.skipped.vehicles}, articles ${written.skipped.articles}, temoignages ${written.skipped.testimonials}`)
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((error) => {
  console.error(redact(error))
  process.exit(1)
})