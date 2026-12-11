import { readFileSync } from "node:fs"

const reportPath = process.argv[2]
if (!reportPath) {
  console.error("Chemin du rapport Compose manquant.")
  process.exit(1)
}

const rawText = readFileSync(reportPath, "utf8")
const start = rawText.indexOf("{")
const end = rawText.lastIndexOf("}")
if (start === -1 || end <= start) {
  console.error("Le scanner Compose n'a pas renvoye de rapport JSON.")
  process.exit(1)
}

let report
try {
  report = JSON.parse(rawText.slice(start, end + 1))
} catch {
  console.error("Le rapport Compose est illisible.")
  process.exit(1)
}

const confirmed = []
const exceptions = []
const falsePositives = []
const unresolved = []

// Le volume nomme n'est monte que par MySQL. KICS le signale comme partage
// des qu'une cle volumes existe, sans second service.
const FALSE_POSITIVE_QUERIES = new Set(["8c978947-0ff6-485c-b0c2-0bfca6026466"])

function severityOf(value) {
  const raw = String(value ?? "").toUpperCase()
  if (raw === "CRITICAL" || raw === "HIGH" || raw === "MEDIUM" || raw === "LOW" || raw === "INFO") return raw
  return "UNKNOWN"
}

function add(severity, id, file, line) {
  const row = [severityOf(severity), String(id || "controle"), `${String(file || "fichier").replaceAll("\\", "/")}:${line ?? "?"}`].join("\t")
  if (FALSE_POSITIVE_QUERIES.has(String(id || ""))) {
    falsePositives.push(row)
    return
  }
  if (severityOf(severity) === "CRITICAL") confirmed.push(row)
  else unresolved.push(row)
}

if (Array.isArray(report.queries)) {
  for (const query of report.queries) {
    const files = Array.isArray(query.files) ? query.files : []
    if (files.length === 0) {
      add(query.severity, query.query_id, query.platform, "?")
      continue
    }
    for (const file of files) {
      add(query.severity, query.query_id, file.file_name, file.line)
    }
  }
} else {
  const failed = Array.isArray(report.results?.failed_checks) ? report.results.failed_checks : []
  for (const check of failed) {
    const line = Array.isArray(check.file_line_range) ? check.file_line_range[0] : "?"
    add(check.severity ?? check.bc_severity, check.check_id, check.file_path ?? check.file_abs_path, line)
  }
}

console.log(
  `Compose : confirmes=${confirmed.length} exceptions_acceptees=${exceptions.length} faux_positifs=${falsePositives.length} non_resolus=${unresolved.length}`,
)
console.log("Seuil bloquant : critique confirme. Les autres constats restent visibles. Aucune valeur de configuration n'est affichee.")
console.log("CONFIRME")
for (const row of confirmed) console.log(row)
console.log("EXCEPTION")
for (const row of exceptions) console.log(row)
console.log("FAUX_POSITIF")
for (const row of falsePositives) console.log(row)
console.log("NON_RESOLU")
for (const row of unresolved) console.log(row)

if (confirmed.length > 0) process.exit(1)
