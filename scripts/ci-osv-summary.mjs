import { readFileSync } from "node:fs"

const reportPath = process.argv[2]
if (!reportPath) {
  console.error("Chemin du rapport OSV manquant.")
  process.exit(1)
}

const report = JSON.parse(readFileSync(reportPath, "utf8"))
const groups = Array.isArray(report.results) ? report.results : []
const counts = { CRITICAL: 0, HIGH: 0, MODERATE: 0, LOW: 0 }
const lines = []

function rank(vulnerability) {
  const advisory = String(vulnerability.database_specific?.severity ?? "").toUpperCase()
  if (advisory === "CRITICAL" || advisory === "HIGH" || advisory === "LOW") return advisory
  if (advisory === "MODERATE" || advisory === "MEDIUM") return "MODERATE"
  const values = Array.isArray(vulnerability.severity) ? vulnerability.severity : []
  let score = 0
  for (const value of values) {
    const raw = typeof value?.score === "number" ? value.score : Number(value?.score)
    if (Number.isFinite(raw) && raw <= 10) score = Math.max(score, raw)
  }
  if (score >= 9) return "CRITICAL"
  if (score >= 7) return "HIGH"
  if (score >= 4) return "MODERATE"
  return "LOW"
}

for (const group of groups) {
  const source = group.source?.path ?? "package-lock.json"
  for (const item of group.packages ?? []) {
    const name = item.package?.name ?? "paquet"
    const version = item.package?.version ?? "?"
    for (const vulnerability of item.vulnerabilities ?? []) {
      const severity = rank(vulnerability)
      counts[severity] += 1
      if (severity === "CRITICAL" || severity === "HIGH") {
        lines.push([severity, `${name}@${version}`, vulnerability.id ?? "OSV", source].join("\t"))
      }
    }
  }
}

const confirmed = lines.filter((line) => line.startsWith("CRITICAL"))
const unresolved = lines.filter((line) => !line.startsWith("CRITICAL"))
console.log(
  `OSV : critiques=${counts.CRITICAL} elevees=${counts.HIGH} moderees=${counts.MODERATE} faibles=${counts.LOW}`,
)
console.log(`confirmes=${confirmed.length} exceptions_acceptees=0 faux_positifs=0 non_resolus=${unresolved.length}`)
console.log("Seuil bloquant : critique confirme. Aucune exception OSV. Les severites elevees restent visibles.")
console.log("CONFIRME")
for (const line of confirmed) console.log(line)
console.log("EXCEPTION")
console.log("FAUX_POSITIF")
console.log("NON_RESOLU")
for (const line of unresolved) console.log(line)
if (counts.CRITICAL > 0) process.exit(1)
