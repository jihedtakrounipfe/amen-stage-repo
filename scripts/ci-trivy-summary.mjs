import { readFileSync } from "node:fs"

const reportPath = process.argv[2]
const label = process.argv[3] ?? "Trivy"
if (!reportPath) {
  console.error("Chemin du rapport Trivy manquant.")
  process.exit(1)
}

// Exception unique, bornee dans le temps. Elle ne s'applique qu'au cross-spawn
// embarque par npm dans l'image Node officielle, pas a une dependance du depot.
// Revue obligatoire le 2027-03-03 : a cette date le CVE redevient bloquant.
const NODE_IMAGE_EXCEPTION = {
  id: "CVE-2026-137199",
  reviewDate: "2027-03-03",
  reason: "cross-spawn 7.0.6 livre avec npm dans node:22.23.5 ; aucune image Node 22 corrigee au 2026-12-03",
}

const raw = JSON.parse(readFileSync(reportPath, "utf8"))
const documents = Array.isArray(raw) ? raw : [raw]
const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 }
const confirmed = []
const exceptions = []
const falsePositives = []
const unresolved = []

function todayUtc() {
  return new Date().toISOString().slice(0, 10)
}

function isNodeNpmCrossSpawn(vulnerability) {
  const id = String(vulnerability.VulnerabilityID ?? "")
  const pkg = String(vulnerability.PkgName ?? "")
  const installed = String(vulnerability.InstalledVersion ?? "")
  const pkgPath = String(vulnerability.PkgPath ?? vulnerability.PkgID ?? "")
  if (id !== NODE_IMAGE_EXCEPTION.id) return false
  if (pkg !== "cross-spawn") return false
  if (!installed.startsWith("7.0.")) return false
  return pkgPath.includes("/npm/node_modules/cross-spawn") || pkgPath.includes("node_modules/npm/node_modules/cross-spawn")
}

function remember(severity) {
  const key = String(severity ?? "LOW").toUpperCase()
  if (counts[key] === undefined) counts[key] = 0
  counts[key] += 1
  return key
}

for (const document of documents) {
  const results = Array.isArray(document.Results) ? document.Results : []
  for (const result of results) {
    const target = result.Target ?? "cible"
    for (const vulnerability of result.Vulnerabilities ?? []) {
      const severity = remember(vulnerability.Severity)
      const id = `${vulnerability.VulnerabilityID ?? "CVE"} ${vulnerability.PkgName ?? ""} ${vulnerability.InstalledVersion ?? ""}`.trim()
      const line = [severity, id, target].join("\t")
      if (isNodeNpmCrossSpawn(vulnerability)) {
        if (todayUtc() >= NODE_IMAGE_EXCEPTION.reviewDate) confirmed.push(line)
        else exceptions.push(line)
        continue
      }
      if (severity === "CRITICAL") confirmed.push(line)
      else unresolved.push(line)
    }
    for (const finding of result.Misconfigurations ?? []) {
      const severity = remember(finding.Severity)
      const line = [severity, finding.ID ?? finding.Title ?? "configuration", target].join("\t")
      if (severity === "CRITICAL") confirmed.push(line)
      else unresolved.push(line)
    }
  }
}

const blocking = confirmed.filter((line) => line.startsWith("CRITICAL"))

console.log(
  `${label} : critiques=${counts.CRITICAL ?? 0} elevees=${counts.HIGH ?? 0} moyennes=${counts.MEDIUM ?? 0} faibles=${counts.LOW ?? 0}`,
)
console.log(`confirmes=${confirmed.length} exceptions_acceptees=${exceptions.length} faux_positifs=${falsePositives.length} non_resolus=${unresolved.length}`)
console.log(
  `Seuil bloquant : critique confirme. Exception ${NODE_IMAGE_EXCEPTION.id} seulement, revue le ${NODE_IMAGE_EXCEPTION.reviewDate}. ${NODE_IMAGE_EXCEPTION.reason}.`,
)
console.log("CONFIRME")
for (const line of confirmed) console.log(line)
console.log("EXCEPTION")
for (const line of exceptions) console.log(line)
console.log("FAUX_POSITIF")
for (const line of falsePositives) console.log(line)
console.log("NON_RESOLU")
for (const line of unresolved) console.log(line)

if (blocking.length > 0) process.exit(1)
