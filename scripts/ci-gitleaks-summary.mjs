import { appendFileSync, existsSync, readFileSync } from "node:fs"

const reportPath = process.argv[2]
if (!reportPath) {
  console.error("Chemin du rapport Gitleaks manquant.")
  process.exit(1)
}

let rows = []
if (existsSync(reportPath)) {
  const raw = readFileSync(reportPath, "utf8").trim()
  if (raw) {
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch {
      console.error("Le rapport Gitleaks est illisible.")
      process.exit(1)
    }
    if (!Array.isArray(parsed)) {
      console.error("Le rapport Gitleaks n'est pas une liste.")
      process.exit(1)
    }
    rows = parsed.map((entry) => ({
      rule: typeof entry.RuleID === "string" ? entry.RuleID : "regle-inconnue",
      file: typeof entry.File === "string" ? entry.File : "fichier-inconnu",
      line: Number.isInteger(entry.StartLine) ? entry.StartLine : 0,
    }))
  }
}

const lines = [
  `Gitleaks : ${rows.length} detection(s) dans les fichiers du checkout.`,
  `confirmes=${rows.length} exceptions_acceptees=0 faux_positifs=0 non_resolus=0`,
  "Seuil bloquant : toute detection confirmee. Aucune exception. Les valeurs ne sont pas affichees.",
  "CONFIRME",
  ...rows.map((entry) => `${entry.rule}\t${entry.file}:${entry.line}`),
  "EXCEPTION",
  "FAUX_POSITIF",
  "NON_RESOLU",
]
console.log(lines.join("\n"))

if (process.env.GITHUB_STEP_SUMMARY) {
  const markdown = [
    "### Gitleaks",
    "",
    `${rows.length} detection(s). Les valeurs ne sont pas affichees.`,
    "",
    ...rows.map((entry) => `- \`${entry.rule}\` dans \`${entry.file}\`, ligne ${entry.line}`),
    "",
  ]
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown.join("\n"))
}

for (const entry of rows) {
  console.log(`::error file=${entry.file},line=${entry.line}::Gitleaks ${entry.rule}`)
}

process.exit(rows.length > 0 ? 1 : 0)
