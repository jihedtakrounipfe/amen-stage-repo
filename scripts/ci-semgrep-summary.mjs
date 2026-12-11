import { readFileSync } from "node:fs"

const reportPath = process.argv[2]
if (!reportPath) {
  console.error("Chemin du rapport Semgrep manquant.")
  process.exit(1)
}

const report = JSON.parse(readFileSync(reportPath, "utf8"))
const results = Array.isArray(report.results) ? report.results : []
const blocking = []
const visible = []

for (const finding of results) {
  const severity = String(finding.extra?.severity ?? "UNKNOWN")
  const line = [
    severity,
    finding.check_id ?? "regle-inconnue",
    `${finding.path ?? "fichier-inconnu"}:${finding.start?.line ?? "?"}`,
  ].join("\t")
  if (severity === "ERROR") blocking.push(line)
  else visible.push(line)
}

console.log(`Semgrep : bloquants=${blocking.length} signales=${visible.length}`)
console.log(`confirmes=${blocking.length} exceptions_acceptees=0 faux_positifs=0 non_resolus=${visible.length}`)
console.log("Seuil bloquant : ERROR confirme. Aucune exception. Le texte des correspondances n'est pas affiche.")
console.log("CONFIRME")
for (const line of blocking) console.log(line)
console.log("EXCEPTION")
console.log("FAUX_POSITIF")
console.log("NON_RESOLU")
for (const line of visible) console.log(line)

function errorKind(error) {
  if (Array.isArray(error?.type)) return String(error.type[0] ?? "")
  return String(error?.type ?? "")
}

if (report.errors?.length) {
  const fatal = report.errors.filter((error) => {
    const kind = errorKind(error)
    return kind !== "" && kind !== "PartialParsing"
  })
  const partial = report.errors.length - fatal.length
  console.log(`Semgrep : erreurs d'analyse partielles=${partial} fatales=${fatal.length}`)
  for (const error of fatal) {
    const file = typeof error.path === "string" ? error.path : "fichier"
    console.log([errorKind(error), file].join("\t"))
  }
  if (fatal.length > 0) process.exit(1)
}
if (blocking.length > 0) process.exit(1)
