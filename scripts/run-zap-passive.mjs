#!/usr/bin/env node
// Scan OWASP ZAP passif (plan d'automatisation : spider + regles passives, aucun scan actif)
// contre l'app locale uniquement. Usage :
//   node scripts/run-zap-passive.mjs [--target URL] [--host-header localhost:3000]
//                                    [--spider-minutes 1] [--max-minutes 15]
//                                    [--fail-on high|medium|low|info|none] [--out DIR] [--image IMG]
//                                    [--plan FICHIER] [--rules FICHIER]
import { spawn, spawnSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import {
  assertPassivePlan,
  minimumZapMinutes,
  parseZapOptions,
  parseZapRules,
  renderZapPlan,
  spideredUrlCount,
  summarizeZapReport,
  zapDockerArgs,
  zapExitCode,
} from "../lib/security-config.ts"

const root = process.cwd()

function fail(message, code = 2) {
  console.error(`[zap] ${message}`)
  process.exit(code)
}

let options
try {
  options = parseZapOptions(process.argv.slice(2), process.env)
} catch (error) {
  fail(error instanceof Error ? error.message : String(error))
}

const rulesPath = path.resolve(root, options.rules)
if (!existsSync(rulesPath)) fail(`Fichier de regles introuvable : ${options.rules}`)
let rules
try {
  rules = parseZapRules(readFileSync(rulesPath, "utf8"))
} catch (error) {
  fail(error instanceof Error ? error.message : String(error))
}

const planPath = path.resolve(root, options.plan)
if (!existsSync(planPath)) fail(`Plan ZAP introuvable : ${options.plan}`)
let plan
try {
  plan = renderZapPlan(readFileSync(planPath, "utf8"), options)
  const jobs = assertPassivePlan(plan)
  const minimum = minimumZapMinutes(jobs, options.spiderMinutes)
  if (options.totalMinutes < minimum) {
    fail(`--max-minutes ${options.totalMinutes} trop court : ${minimum} minutes minimum pour ce plan`)
  }
} catch (error) {
  fail(error instanceof Error ? error.message : String(error))
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-")
const workDir = path.resolve(root, options.outDir, stamp)
mkdirSync(workDir, { recursive: true })
copyFileSync(rulesPath, path.join(workDir, "zap-baseline.conf"))
writeFileSync(path.join(workDir, "zap-passive-plan.yaml"), plan)

if (spawnSync("docker", ["version", "--format", "{{.Server.Version}}"], { stdio: "ignore" }).status !== 0) {
  fail("Docker n'est pas disponible")
}
if (spawnSync("docker", ["image", "inspect", options.image], { stdio: "ignore" }).status !== 0) {
  console.log(`[zap] Telechargement de ${options.image}`)
  if (spawnSync("docker", ["pull", options.image], { stdio: "inherit" }).status !== 0) {
    fail(`Image introuvable : ${options.image}`)
  }
}
const imageInfo = spawnSync(
  "docker",
  ["image", "inspect", options.image, "--format", "{{index .RepoDigests 0}} {{.Created}}"],
  { encoding: "utf8" },
).stdout.trim()

const containerName = `tc-zap-passive-${process.pid}`
const args = zapDockerArgs(options, { workDir, containerName })
console.log(`[zap] Cible : ${options.target} (Host: ${options.hostHeader})`)
console.log(`[zap] Image : ${options.image} (${imageInfo})`)
console.log(`[zap] Spider : ${options.spiderMinutes} min, duree maximale : ${options.totalMinutes} min`)
console.log(`[zap] Rapports : ${path.relative(root, workDir)}`)

const started = Date.now()
const child = spawn("docker", args, { stdio: ["ignore", "pipe", "pipe"] })
let output = ""
child.stdout.on("data", (chunk) => {
  output += chunk
  process.stdout.write(chunk)
})
child.stderr.on("data", (chunk) => {
  output += chunk
  process.stderr.write(chunk)
})

let timedOut = false
const timer = setTimeout(() => {
  timedOut = true
  console.error(`[zap] Duree maximale atteinte, arret du conteneur ${containerName}`)
  spawnSync("docker", ["rm", "-f", containerName], { stdio: "ignore" })
}, options.totalMinutes * 60_000)

const zapStatus = await new Promise((resolve) => child.on("close", (code) => resolve(code ?? 3)))
clearTimeout(timer)
const seconds = Math.round((Date.now() - started) / 1000)

const reportPath = path.join(workDir, "zap-report.json")
if (timedOut) fail(`Scan interrompu apres ${seconds} s`)
if (!existsSync(reportPath)) fail(`Aucun rapport JSON produit (code ZAP ${zapStatus})`)

const summary = summarizeZapReport(JSON.parse(readFileSync(reportPath, "utf8")), rules)
const exitCode = zapExitCode(summary, options.failOn)
const record = {
  target: options.target.toString(),
  hostHeader: options.hostHeader,
  image: options.image,
  imageDigest: imageInfo,
  durationSeconds: seconds,
  spideredUrls: spideredUrlCount(output),
  zapStatus,
  failOn: options.failOn,
  exitCode,
  ...summary,
}
writeFileSync(path.join(workDir, "zap-summary.json"), `${JSON.stringify(record, null, 2)}\n`)

console.log("")
console.log(`[zap] Duree : ${seconds} s, URLs explorees : ${record.spideredUrls ?? "inconnu"}`)
console.log(
  `[zap] Alertes brutes : High ${summary.raw.high}, Medium ${summary.raw.medium}, Low ${summary.raw.low}, Info ${summary.raw.info}`,
)
console.log(
  `[zap] Apres regles : High ${summary.effective.high}, Medium ${summary.effective.medium}, Low ${summary.effective.low}, Info ${summary.effective.info}`,
)
for (const alert of summary.alerts) {
  console.log(`  [${alert.risk}] ${alert.pluginId} ${alert.name} (${alert.instances}) -> ${alert.action}`)
}
console.log(`[zap] Seuil --fail-on ${options.failOn} : code de sortie ${exitCode}`)
process.exit(exitCode)
