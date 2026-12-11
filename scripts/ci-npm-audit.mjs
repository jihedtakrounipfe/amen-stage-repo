import { spawnSync } from "node:child_process"
import { appendFileSync } from "node:fs"

const result = spawnSync("npm", ["audit", "--omit=dev", "--json"], {
  encoding: "utf8",
  shell: process.platform === "win32",
  env: process.env,
})

if (result.error) {
  console.error("npm audit n'a pas pu demarrer.")
  process.exit(1)
}

const stdout = result.stdout || ""
const start = stdout.indexOf("{")
const end = stdout.lastIndexOf("}")
if (start === -1 || end <= start) {
  console.error("npm audit n'a pas renvoye de rapport JSON.")
  process.exit(1)
}

let report
try {
  report = JSON.parse(stdout.slice(start, end + 1))
} catch {
  console.error("Le rapport npm audit est illisible.")
  process.exit(1)
}

const counts = report.metadata?.vulnerabilities
if (!counts || typeof counts.critical !== "number") {
  console.error("Le rapport npm audit ne contient pas de compte par severite.")
  process.exit(1)
}

const rows = Object.values(report.vulnerabilities || {})
  .map((entry) => ({ name: entry.name, severity: entry.severity }))
  .filter((entry) => entry.name && entry.severity)
  .sort((a, b) => a.severity.localeCompare(b.severity) || a.name.localeCompare(b.name))

const confirmed = rows.filter((entry) => entry.severity === "critical")
const unresolved = rows.filter((entry) => entry.severity !== "critical")
const lines = [
  "Audit des dependances de production",
  `critiques=${counts.critical} elevees=${counts.high} moderees=${counts.moderate} faibles=${counts.low} total=${counts.total}`,
  `confirmes=${confirmed.length} exceptions_acceptees=0 faux_positifs=0 non_resolus=${unresolved.length}`,
  "Seuil bloquant : critique confirme. Aucune exception npm. Les severites elevees restent visibles.",
  "CONFIRME",
  ...confirmed.map((entry) => `${entry.severity}\t${entry.name}`),
  "EXCEPTION",
  "FAUX_POSITIF",
  "NON_RESOLU",
  ...unresolved.map((entry) => `${entry.severity}\t${entry.name}`),
]

console.log(lines.join("\n"))

if (process.env.GITHUB_STEP_SUMMARY) {
  const markdown = [
    "### Audit des dependances de production",
    "",
    "| Severite | Nombre |",
    "|---|---:|",
    `| Critique | ${counts.critical} |`,
    `| Elevee | ${counts.high} |`,
    `| Moderee | ${counts.moderate} |`,
    `| Faible | ${counts.low} |`,
    "",
    "Le job echoue seulement si un critique confirme est present. Exceptions acceptees : 0. Faux positifs : 0.",
    "",
    ...rows.map((entry) => `- ${entry.severity} : \`${entry.name}\``),
    "",
  ]
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown.join("\n"))
}

for (const entry of rows) {
  if (entry.severity === "critical") {
    console.log(`::error::Vulnerabilite critique de production : ${entry.name}`)
  }
}

process.exit(counts.critical > 0 ? 1 : 0)
