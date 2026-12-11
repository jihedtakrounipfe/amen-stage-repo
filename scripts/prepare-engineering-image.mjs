#!/usr/bin/env node
/**
 * Prépare / vérifie un rebuild local SÛR de tradingcampany-engineering-app.
 * N'exécute PAS docker build, n'arrête PAS les conteneurs live.
 *
 * Usage: node scripts/prepare-engineering-image.mjs
 */
import { existsSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const failures = []
const notes = []

function ok(msg) {
  console.log(`OK  ${msg}`)
}
function fail(msg) {
  failures.push(msg)
  console.log(`FAIL ${msg}`)
}
function note(msg) {
  notes.push(msg)
  console.log(`NOTE ${msg}`)
}

const requiredSources = [
  "Dockerfile",
  "docker-compose.yml",
  ".dockerignore",
  "lib/security-headers.js",
  "lib/security-headers.test.ts",
  "next.config.js",
  "package.json",
  "package-lock.json",
]

for (const rel of requiredSources) {
  if (existsSync(join(root, rel))) ok(`source presente: ${rel}`)
  else fail(`source manquante: ${rel}`)
}

const dockerignore = readFileSync(join(root, ".dockerignore"), "utf8")
const patterns = dockerignore
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"))

function matchesIgnore(relPath, pattern) {
  const norm = relPath.replace(/\\/g, "/")
  if (pattern === norm || pattern === `./${norm}`) return true
  if (pattern.endsWith("/**") && (norm === pattern.slice(0, -3) || norm.startsWith(pattern.slice(0, -2)))) {
    return true
  }
  if (pattern.startsWith("*.") && norm.endsWith(pattern.slice(1))) return true
  if (pattern.endsWith(".*") && norm.startsWith(pattern.slice(0, -1))) return true
  if (pattern.includes("*") || pattern.includes("?")) {
    const re = new RegExp(
      `^${pattern
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*\*/g, ".*")
        .replace(/\*/g, "[^/]*")
        .replace(/\?/g, ".")}$`,
    )
    return re.test(norm) || re.test(norm.split("/").pop() || "")
  }
  return pattern === "lib" || pattern === "lib/" || pattern.startsWith("lib/")
    ? norm === "lib" || norm.startsWith("lib/")
    : false
}

const criticalPaths = ["lib/security-headers.js", "next.config.js", "middleware.ts"]
for (const rel of criticalPaths) {
  const hit = patterns.find((p) => matchesIgnore(rel, p))
  if (hit) fail(`${rel} exclu du build context par .dockerignore: ${hit}`)
  else ok(`${rel} inclus dans le build context`)
}

const dockerfile = readFileSync(join(root, "Dockerfile"), "utf8")
if (!dockerfile.includes("USER 1001") && !dockerfile.includes("USER nextjs")) {
  fail("Dockerfile sans USER non-root")
} else {
  ok("Dockerfile declare un USER non-root")
}
if (!dockerfile.includes("DOCKER_BUILD=1")) {
  fail("DOCKER_BUILD=1 absent (standalone requis)")
} else {
  ok("DOCKER_BUILD=1 present pour output standalone")
}

const compose = readFileSync(join(root, "docker-compose.yml"), "utf8")
for (const needle of [
  "127.0.0.1:3000:3000",
  "no-new-privileges:true",
  "cap_drop:",
  "read_only: true",
  'user: "1001:1001"',
  'SECURITY_HSTS: "false"',
]) {
  if (compose.includes(needle)) ok(`compose: ${needle}`)
  else fail(`compose manque: ${needle}`)
}

if (existsSync(join(root, ".env.docker"))) {
  const envDocker = readFileSync(join(root, ".env.docker"), "utf8")
  const has = (key) => new RegExp(`^${key}=.+`, "m").test(envDocker)
  if (has("AUTH_SECRET") || has("NEXTAUTH_SECRET")) ok(".env.docker: AUTH_SECRET/NEXTAUTH_SECRET present")
  else fail(".env.docker: AUTH_SECRET ou NEXTAUTH_SECRET manquant")
  if (has("SECURITY_LOG_SALT")) ok(".env.docker: SECURITY_LOG_SALT present")
  else fail(".env.docker: SECURITY_LOG_SALT manquant (requis runtime, voir .env.docker.example)")
  if (/^SECURITY_HSTS=/m.test(envDocker)) ok(".env.docker: SECURITY_HSTS declare")
  else note(".env.docker: SECURITY_HSTS absent (compose force false pour HTTP local)")
} else {
  fail(".env.docker absent — copier depuis .env.docker.example avant up")
}

const nextConfig = readFileSync(join(root, "next.config.js"), "utf8")
if (nextConfig.includes("securityHeaderRules") && nextConfig.includes("./lib/security-headers")) {
  ok("next.config.js branche securityHeaderRules")
} else {
  fail("next.config.js n'importe pas lib/security-headers")
}

console.log("")
console.log("=== Checklist rebuild HUMAIN (ne pas lancer depuis cet agent) ===")
console.log("1. Completer .env.docker (SECURITY_LOG_SALT, secrets deja presents).")
console.log("2. Optionnel: docker pull node:22-bookworm-slim")
console.log("3. docker compose build app")
console.log("4. docker tag tradingcampany-engineering-app:local tradingcampany-engineering-app:scan")
console.log("5. docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:0.77.0 image --severity CRITICAL,HIGH --scanners vuln tradingcampany-engineering-app:local")
console.log("6. docker compose up -d app   # recreate CONTROLE, hors fenetre agent Docker")
console.log("7. curl -sI http://127.0.0.1:3000 | findstr /I \"Content-Security-Policy X-Frame-Options\"")
console.log("")
console.log("INTERDIT pour cet agent: recreate/restart app-1/mysql-1, rebuild destructif live.")
console.log("")

if (notes.length) {
  console.log(`Notes: ${notes.length}`)
}
if (failures.length) {
  console.log(`READY: NON (${failures.length} prealable(s))`)
  process.exit(1)
}
console.log("READY: OUI — prealable rebuild local satisfaits (execution humaine).")
process.exit(0)
