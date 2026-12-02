import fs from "node:fs"
import { parseDatabaseTarget } from "../lib/catalog-import/local-database"
import { executeAmenPublicImport } from "../lib/catalog-import/amen/execute"
import { validateAmenPublicCatalog } from "../lib/catalog-import/amen/validate"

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
    console.error("Usage : npx tsx scripts/import-public-catalog.ts --file export.json [--confirm]")
    console.error("Sans --confirm, la commande reste une simulation et n'ouvre pas la base.")
    process.exit(1)
  }
  const confirm = process.argv.includes("--confirm")
  const input = JSON.parse(fs.readFileSync(file, "utf8"))
  const result = validateAmenPublicCatalog(input)
  console.log("Mode : " + (confirm ? "ecriture locale" : "simulation"))
  console.log("Ordre :")
  for (const step of result.order) console.log("  " + step)
  console.log(`Volumes : categories ${result.counts.categories}, produits ${result.counts.products}, images ${result.counts.productImages}, annonces ${result.counts.announcements}, vehicules ${result.counts.vehicles}`)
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
    const written = await executeAmenPublicImport(prisma, input)
    console.log(`Crees : categories ${written.created.categories}, produits ${written.created.products}, images ${written.created.productImages}, annonces ${written.created.announcements}, vehicules ${written.created.vehicles}`)
    console.log(`Deja presents, laisses inchanges : categories ${written.skipped.categories}, produits ${written.skipped.products}, images ${written.skipped.productImages}, annonces ${written.skipped.announcements}, vehicules ${written.skipped.vehicles}`)
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((error) => {
  console.error(redact(error))
  process.exit(1)
})
