#!/usr/bin/env node
// Validation de la stack de surveillance (monitoring/**) avec les validateurs officiels,
// executes via `docker run --rm` aux versions d'images epinglees dans monitoring/docker-compose.monitoring.yml.
//
// Usage : node scripts/validate-monitoring.mjs [--live] [--inject-synthetic] [--skip-loki-runtime] [--skip-alloy-pipeline]
//   --live                 verifie aussi la stack demarree (Prometheus, Loki, Grafana, Alertmanager sur 127.0.0.1)
//   --inject-synthetic     (avec --live) pousse dans Loki des evenements de securite synthetiques (label synthetic="true")
//                          puis verifie que le ruler Loki declenche l'alerte et qu'Alertmanager la recoit
//   --skip-loki-runtime    ne lance pas le Loki ephemere qui valide la syntaxe LogQL des regles du ruler
//   --skip-alloy-pipeline  ne rejoue pas le pipeline loki.process d'Alloy sur des lignes d'exemple
import { spawnSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const MON = join(ROOT, "monitoring")
const COMPOSE_FILE = join(MON, "docker-compose.monitoring.yml")
const PROJECT = "tradingcampany-monitoring"
const args = new Set(process.argv.slice(2))
const LIVE = args.has("--live")
const SKIP_LOKI_RUNTIME = args.has("--skip-loki-runtime")
const SKIP_ALLOY_PIPELINE = args.has("--skip-alloy-pipeline")
const INJECT = args.has("--inject-synthetic")

const results = []

function record(name, ok, detail, { warn = false } = {}) {
  const status = ok ? "PASS" : warn ? "WARN" : "FAIL"
  results.push({ name, status, detail })
  const lines = String(detail ?? "").trim().split(/\r?\n/).filter(Boolean)
  console.log(`\n[${status}] ${name}`)
  for (const line of lines.slice(0, 40)) console.log(`    ${line}`)
  if (lines.length > 40) console.log(`    ... (${lines.length - 40} lignes supplementaires)`)
}

function run(cmd, cmdArgs, opts = {}) {
  const res = spawnSync(cmd, cmdArgs, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024, ...opts })
  const output = `${res.stdout ?? ""}${res.stderr ?? ""}`.trim()
  return { code: res.status ?? (res.error ? 127 : 1), output: res.error ? String(res.error) : output }
}

function bind(src, dst) {
  return ["--mount", `type=bind,src=${src},dst=${dst},readonly`]
}

function listFiles(dir, ext) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name)
    if (e.isDirectory()) return listFiles(p, ext)
    return p.endsWith(ext) ? [p] : []
  })
}

async function loadYaml() {
  try {
    const mod = await import("js-yaml")
    return mod.default ?? mod
  } catch {
    return null
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function fetchText(url, init) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(10000) })
  return { status: res.status, body: await res.text() }
}

// ---------------------------------------------------------------------------
// 0. Images epinglees (source de verite : le compose de monitoring)
// ---------------------------------------------------------------------------
const composeText = readFileSync(COMPOSE_FILE, "utf8")
const images = {}
for (const m of composeText.matchAll(/^\s+image:\s*(\S+)\s*$/gm)) {
  const ref = m[1]
  const repo = ref.slice(0, ref.lastIndexOf(":"))
  images[repo.split("/").pop()] = ref
}
const IMG = {
  prometheus: images["prometheus"],
  alertmanager: images["alertmanager"],
  loki: images["loki"],
  alloy: images["alloy"],
  blackbox: images["blackbox-exporter"],
}
console.log("Images epinglees :", JSON.stringify(images, null, 2))

// ---------------------------------------------------------------------------
// 1. Politique de securite statique du compose et des fichiers monitoring/**
// ---------------------------------------------------------------------------
{
  const problems = []
  for (const ref of Object.values(images)) {
    const tag = ref.slice(ref.lastIndexOf(":") + 1)
    if (!ref.includes(":") || tag === "latest" || tag.includes("/")) problems.push(`image non epinglee : ${ref}`)
  }
  for (const m of composeText.matchAll(/^\s+-\s*"?([^"\s]+:\d+(?::\d+)?)"?\s*$/gm)) {
    const spec = m[1]
    if (/^\d+:\d+$/.test(spec) || (/^[\d.]+:\d+:\d+$/.test(spec) && !spec.startsWith("127.0.0.1:"))) {
      problems.push(`port publie hors 127.0.0.1 : ${spec}`)
    }
  }
  for (const m of composeText.matchAll(/^\s+-\s*(\S*docker\.sock\S*)\s*$/gm)) {
    if (!m[1].endsWith(":ro")) problems.push(`socket Docker monte en ecriture : ${m[1]}`)
  }
  const expect = {
    GF_AUTH_ANONYMOUS_ENABLED: '"false"',
    GF_USERS_ALLOW_SIGN_UP: '"false"',
  }
  for (const [k, v] of Object.entries(expect)) {
    if (!new RegExp(`${k}:\\s*${v}`).test(composeText)) problems.push(`${k} doit valoir ${v}`)
  }
  if (!/GF_SECURITY_ADMIN_PASSWORD:\s*\$\{GRAFANA_ADMIN_PASSWORD:\?/.test(composeText)) {
    problems.push("GF_SECURITY_ADMIN_PASSWORD doit etre une variable obligatoire ${GRAFANA_ADMIN_PASSWORD:?...}")
  }
  if (!/^name:\s*tradingcampany-monitoring\s*$/m.test(composeText)) problems.push("projet compose distinct manquant (name: tradingcampany-monitoring)")
  if (/tradingcampany-engineering_default/.test(composeText)) problems.push("la stack ne doit pas rejoindre le reseau tradingcampany-engineering_default")

  const secretRe = /(password|passwd|secret|api[_-]?key|token)\s*[:=]\s*["']?(?!\$\{)(?!change-me)[A-Za-z0-9+/_.-]{8,}/i
  const scanned = listFiles(MON, "").filter((f) => /\.(ya?ml|alloy|json|example)$/.test(f))
  for (const f of scanned) {
    readFileSync(f, "utf8").split(/\r?\n/).forEach((line, i) => {
      if (/^\s*(#|\/\/)/.test(line)) return
      if (secretRe.test(line)) problems.push(`secret potentiel en clair : ${relative(ROOT, f)}:${i + 1}`)
    })
  }
  record(
    "Politique statique (images epinglees, ports 127.0.0.1, socket :ro, Grafana durci, aucun secret en clair)",
    problems.length === 0,
    problems.length ? problems.join("\n") : `${Object.keys(images).length} images, ${scanned.length} fichiers scannes`,
  )

  const realEnv = join(MON, ".env.monitoring.local")
  if (existsSync(realEnv)) {
    const ig = run("git", ["-C", ROOT, "check-ignore", "-q", "monitoring/.env.monitoring.local"])
    record(
      "monitoring/.env.monitoring.local ignore par git",
      ig.code === 0,
      ig.code === 0 ? "ignore" : "NON ignore : ajouter 'monitoring/.env.monitoring.local' a .gitignore avant tout commit",
      { warn: true },
    )
  }
}

// ---------------------------------------------------------------------------
// 2. docker compose config
// ---------------------------------------------------------------------------
{
  const envFile = existsSync(join(MON, ".env.monitoring.local")) ? join(MON, ".env.monitoring.local") : join(MON, ".env.monitoring.example")
  const r = run("docker", ["compose", "-p", PROJECT, "-f", COMPOSE_FILE, "--env-file", envFile, "config", "--quiet"])
  record(`docker compose config --quiet (env : ${relative(ROOT, envFile)})`, r.code === 0, r.output || "configuration valide")
  const r2 = run("docker", ["compose", "-p", PROJECT, "-f", COMPOSE_FILE, "--env-file", envFile, "config", "--services"])
  record("docker compose config --services", r2.code === 0, r2.output.replace(/\r?\n/g, ", "))
}

// ---------------------------------------------------------------------------
// 3. Prometheus : promtool check config / check rules / test rules
// ---------------------------------------------------------------------------
{
  const promDir = join(MON, "prometheus")
  const base = ["run", "--rm", "--network", "none", "--entrypoint", "/bin/promtool", ...bind(promDir, "/etc/prometheus"), IMG.prometheus]
  const ver = run("docker", ["run", "--rm", "--entrypoint", "/bin/promtool", IMG.prometheus, "--version"])
  console.log(`\npromtool : ${ver.output.split(/\r?\n/)[0]}`)

  let r = run("docker", [...base, "check", "config", "/etc/prometheus/prometheus.yml"])
  record(`promtool check config (${IMG.prometheus})`, r.code === 0, r.output)

  const ruleFiles = listFiles(join(promDir, "rules"), ".yml").map((f) => `/etc/prometheus/rules/${relative(join(promDir, "rules"), f).replace(/\\/g, "/")}`)
  r = run("docker", [...base, "check", "rules", ...ruleFiles])
  record(`promtool check rules (${ruleFiles.length} fichiers)`, r.code === 0, r.output)

  r = run("docker", [...base, "test", "rules", "/etc/prometheus/tests/alert-rules.test.yml"])
  record("promtool test rules (tests unitaires d'alertes)", r.code === 0, r.output)
}

// ---------------------------------------------------------------------------
// 4. Alertmanager : amtool check-config + tests de routage
// ---------------------------------------------------------------------------
{
  const amDir = join(MON, "alertmanager")
  const base = ["run", "--rm", "--network", "none", "--entrypoint", "/bin/amtool", ...bind(amDir, "/etc/alertmanager"), IMG.alertmanager]
  let r = run("docker", [...base, "check-config", "/etc/alertmanager/alertmanager.yml"])
  record(`amtool check-config (${IMG.alertmanager})`, r.code === 0, r.output)

  const cases = [
    [["alertname=Watchdog", "severity=none"], "blackhole"],
    [["alertname=AppHealthcheckFailing", "severity=critical", "service=app"], "local-critical"],
    [["alertname=AppProbeLatencyHigh", "severity=warning", "service=app"], "local-warning"],
    [["alertname=SecurityAnomalyDetected", "severity=critical", "category=security", "event=security.anomaly_detected"], "local-security"],
    [["alertname=SecuritySessionInvalidSpike", "severity=info", "category=security"], "local-security"],
    [["alertname=Inconnue"], "local-default"],
  ]
  const failures = []
  const lines = []
  for (const [labels, expected] of cases) {
    const t = run("docker", [...base, "config", "routes", "test", "--config.file=/etc/alertmanager/alertmanager.yml", `--verify.receivers=${expected}`, ...labels])
    lines.push(`${labels.join(" ")} -> ${t.output.split(/\r?\n/)[0]}`)
    if (t.code !== 0) failures.push(`${labels.join(" ")} : attendu ${expected}`)
  }
  record("amtool config routes test (routage par severite / categorie)", failures.length === 0, [...lines, ...failures].join("\n"))
}

// ---------------------------------------------------------------------------
// 5. Loki : -verify-config + regles du ruler (structure + syntaxe LogQL)
// ---------------------------------------------------------------------------
const yaml = await loadYaml()
const lokiRuleFiles = listFiles(join(MON, "loki", "rules"), ".yml")
const lokiExprs = []
{
  const lokiDir = join(MON, "loki")
  const r = run("docker", [
    "run", "--rm", "--network", "none", ...bind(join(lokiDir, "loki.yml"), "/etc/loki/loki.yml"), ...bind(join(lokiDir, "rules"), "/etc/loki/rules"),
    IMG.loki, "-config.file=/etc/loki/loki.yml", "-config.expand-env=true", "-verify-config",
  ])
  record(`loki -verify-config (${IMG.loki})`, r.code === 0, r.output || "config valide")

  const problems = []
  let alertCount = 0
  for (const f of lokiRuleFiles) {
    const rel = relative(ROOT, f)
    const text = readFileSync(f, "utf8")
    if (yaml) {
      let doc
      try {
        doc = yaml.load(text)
      } catch (e) {
        problems.push(`${rel} : YAML invalide (${e.message})`)
        continue
      }
      for (const g of doc?.groups ?? []) {
        for (const rule of g.rules ?? []) {
          const id = rule.alert ?? rule.record
          if (!id || !rule.expr) problems.push(`${rel} : regle sans nom ou expr dans ${g.name}`)
          lokiExprs.push({ id, expr: rule.expr })
          if (rule.alert) {
            alertCount++
            if (!["critical", "warning", "info"].includes(rule.labels?.severity)) problems.push(`${id} : severity manquante/invalide`)
            for (const k of ["summary", "description", "runbook"]) if (!rule.annotations?.[k]) problems.push(`${id} : annotation ${k} manquante`)
          }
        }
      }
    } else {
      for (const m of text.matchAll(/^\s+-\s*(?:alert|record):\s*(\S+)\s*\n\s+expr:\s*(.+)$/gm)) lokiExprs.push({ id: m[1], expr: m[2].trim() })
    }
  }
  for (const { id, expr } of lokiExprs) {
    const selectors = String(expr).match(/\{[^}]*\}/g) ?? []
    if (selectors.some((s) => /\b(ip_hash|user_ref|route)\s*=/.test(s))) problems.push(`${id} : label non borne dans le selecteur de flux`)
    if (/by\s*\([^)]*\b(ip_hash|user_ref)\b/.test(expr)) problems.push(`${id} : agregation par donnee personnelle (ip_hash/user_ref)`)
  }
  record(
    `Regles Loki : structure (severity/summary/description/runbook) et cardinalite${yaml ? "" : " [js-yaml absent : extraction regex]"}`,
    problems.length === 0,
    problems.length ? problems.join("\n") : `${lokiExprs.length} regles (${alertCount} alertes) dans ${lokiRuleFiles.length} fichier(s)`,
  )

  if (!SKIP_LOKI_RUNTIME) {
    const name = `validate-monitoring-loki-${process.pid}`
    const start = run("docker", [
      "run", "-d", "--rm", "--name", name, "-p", "127.0.0.1::3100",
      ...bind(join(lokiDir, "loki.yml"), "/etc/loki/loki.yml"), ...bind(join(lokiDir, "rules"), "/etc/loki/rules"),
      IMG.loki, "-config.file=/etc/loki/loki.yml", "-config.expand-env=true",
    ])
    if (start.code !== 0) {
      record("Loki ephemere (validation LogQL)", false, start.output)
    } else {
      try {
        const port = run("docker", ["port", name, "3100/tcp"]).output.split(/\r?\n/)[0].split(":").pop()
        const baseUrl = `http://127.0.0.1:${port}`
        let ready = false
        for (let i = 0; i < 60 && !ready; i++) {
          try {
            ready = (await fetchText(`${baseUrl}/ready`)).status === 200
          } catch {}
          if (!ready) await sleep(1000)
        }
        const lines = []
        const fails = []
        for (const { id, expr } of lokiExprs) {
          const res = await fetchText(`${baseUrl}/loki/api/v1/format_query?query=${encodeURIComponent(expr)}`)
          if (res.status === 200) lines.push(`OK  ${id}`)
          else fails.push(`ERR ${id} : HTTP ${res.status} ${res.body.slice(0, 200)}`)
        }
        let loaded = 0
        for (let i = 0; i < 20; i++) {
          const rules = JSON.parse((await fetchText(`${baseUrl}/prometheus/api/v1/rules`)).body)
          loaded = (rules.data?.groups ?? []).reduce((n, g) => n + g.rules.length, 0)
          if (loaded >= lokiExprs.length) break
          await sleep(1500)
        }
        lines.push(`ruler : ${loaded}/${lokiExprs.length} regles chargees (/prometheus/api/v1/rules)`)
        if (loaded < lokiExprs.length) fails.push("toutes les regles n'ont pas ete chargees par le ruler")
        record(`Loki ephemere ${IMG.loki} : syntaxe LogQL (format_query) + chargement ruler`, ready && fails.length === 0, [...lines, ...fails].join("\n"))
      } catch (e) {
        record("Loki ephemere (validation LogQL)", false, String(e))
      } finally {
        run("docker", ["rm", "-f", name])
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 6. Alloy : fmt + validate
// ---------------------------------------------------------------------------
{
  const alloyFile = join(MON, "alloy", "config.alloy")
  const base = ["run", "--rm", "--network", "none", ...bind(join(MON, "alloy"), "/etc/alloy"), IMG.alloy]
  const fmt = run("docker", [...base, "fmt", "/etc/alloy/config.alloy"])
  const same = fmt.code === 0 && fmt.output.replace(/\r\n/g, "\n").trim() === readFileSync(alloyFile, "utf8").replace(/\r\n/g, "\n").trim()
  record(`alloy fmt (${IMG.alloy})`, fmt.code === 0 && same, fmt.code !== 0 ? fmt.output : same ? "syntaxe valide, fichier deja formate" : "syntaxe valide mais formatage different (lancer alloy fmt -w)", { warn: fmt.code === 0 })
  const val = run("docker", [...base, "validate", "/etc/alloy/config.alloy"])
  record("alloy validate", val.code === 0, val.output || "configuration valide")

  if (!SKIP_ALLOY_PIPELINE) await testAlloyPipeline(alloyFile)
}

// Rejoue le bloc loki.process reel sur des lignes d'exemple (source fichier -> loki.echo)
// et verifie labels bornes, liste blanche et masquage. Aucun acces au socket Docker.
async function testAlloyPipeline(alloyFile) {
  const blocks = readFileSync(alloyFile, "utf8").replace(/\r\n/g, "\n").split(/^(?=[a-z][\w.]* (?:"[^"]*" )?\{)/m)
  const processBlock = blocks.find((b) => b.startsWith('loki.process "security"'))
  if (!processBlock) return record("Pipeline Alloy (rejeu loki.process)", false, 'bloc loki.process "security" introuvable')
  const testConfig = [
    'local.file_match "sample" {\n\tpath_targets = [{"__path__" = "/sample/app.log", "service" = "app", "container" = "tradingcampany-engineering-app-1"}]\n}\n',
    'loki.source.file "sample" {\n\ttargets    = local.file_match.sample.targets\n\tforward_to = [loki.process.security.receiver]\n}\n',
    processBlock.replace("forward_to = [loki.write.local.receiver]", "forward_to = [loki.echo.out.receiver]").replace(/\n\/\/[^\n]*\n*$/, "\n"),
    'loki.echo "out" { }\n',
  ].join("\n")
  const ts = new Date().toISOString()
  const sample = [
    { ts, level: "warn", logger: "security", event: "auth.login_failure", outcome: "failure", route: "/api/auth/callback/credentials", ip_hash: "iphash-abc123", user_ref: "usr_42", role: "anonymous", reason: "invalid_credentials", note: "tentative pour jane.doe@example.com" },
    { ts, level: "error", logger: "security", event: "security.anomaly_detected", outcome: "blocked", route: "/share/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789", ip_hash: "iphash-def456", user_ref: "usr_7", role: "CLIENT", reason: "token_replay" },
    { ts, level: "info", logger: "security", event: "monitoring.heartbeat", outcome: "success", route: "/api/health", role: "system", reason: "heartbeat" },
    { ts, level: "info", logger: "security", event: "evil.unbounded_value_123", outcome: "success", route: "/x", ip_hash: "h", user_ref: "u", role: "ADMIN", reason: "test" },
  ].map((o) => JSON.stringify(o))
  sample.push(" ✓ Ready in 268ms")
  const { mkdtempSync, writeFileSync, rmSync } = await import("node:fs")
  const { tmpdir } = await import("node:os")
  const dir = mkdtempSync(join(tmpdir(), "validate-alloy-"))
  try {
    writeFileSync(join(dir, "config.alloy"), testConfig)
    writeFileSync(join(dir, "app.log"), `${sample.join("\n")}\n`)
    const name = `validate-monitoring-alloy-${process.pid}`
    const start = run("docker", ["run", "-d", "--rm", "--name", name, "--network", "none", "--entrypoint", "/bin/alloy", ...bind(dir, "/sample"), IMG.alloy, "run", "--storage.path=/tmp/alloy", "/sample/config.alloy"])
    if (start.code !== 0) return record("Pipeline Alloy (rejeu loki.process)", false, start.output)
    let out = ""
    for (let i = 0; i < 20; i++) {
      await sleep(1000)
      out = run("docker", ["logs", name]).output
      if ((out.match(/component_id=loki\.echo\.out/g) ?? []).length >= sample.length) break
    }
    run("docker", ["rm", "-f", name])
    const entries = out.split(/\r?\n/).filter((l) => l.includes("component_id=loki.echo.out"))
    const problems = []
    const find = (needle) => entries.find((e) => e.includes(needle)) ?? ""
    const failure = find("auth.login_failure")
    const anomaly = find("security.anomaly_detected")
    const heartbeat = find("monitoring.heartbeat")
    const evil = find("evil.unbounded")
    const plain = find("Ready in")
    if (entries.length < sample.length) problems.push(`${entries.length}/${sample.length} lignes recues par loki.echo`)
    if (!/labels="?\{[^}]*event=\\?"auth\.login_failure/.test(failure)) problems.push("label event=auth.login_failure absent")
    if (!/labels="?\{[^}]*logger=\\?"security/.test(failure)) problems.push("label logger=security absent")
    if (!/labels="?\{[^}]*level=\\?"warn/.test(failure)) problems.push("label level=warn absent")
    if (!/labels="?\{[^}]*event=\\?"monitoring\.heartbeat/.test(heartbeat)) problems.push("label event=monitoring.heartbeat absent")
    if (/labels="?\{[^}]*\b(ip_hash|user_ref|route|role|outcome)=/.test(entries.join("\n"))) problems.push("label non borne detecte (ip_hash/user_ref/route/role/outcome)")
    if (/labels="?\{[^}]*event=/.test(evil)) problems.push("evenement hors liste blanche promu en label")
    if (/labels="?\{[^}]*event=/.test(plain)) problems.push("ligne non JSON etiquetee a tort")
    if (/jane\.doe@example\.com/.test(failure) || !/<email>/.test(failure)) problems.push("adresse e-mail non masquee")
    if (/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/.test(anomaly) || !/<token>/.test(anomaly)) problems.push("jeton de chemin non masque")
    const labelsOf = (e) => e.match(/labels="?(\{[^}]*\})/)?.[1] ?? "?"
    record(
      `Pipeline Alloy ${IMG.alloy} (rejeu du vrai loki.process sur 5 lignes d'exemple)`,
      problems.length === 0,
      [
        `auth.login_failure -> ${labelsOf(failure)}`,
        `security.anomaly_detected -> ${labelsOf(anomaly)}`,
        `monitoring.heartbeat -> ${labelsOf(heartbeat)}`,
        `evenement hors liste blanche -> ${labelsOf(evil)}`,
        `ligne Next.js non JSON -> ${labelsOf(plain)}`,
        `masquage e-mail : ${/<email>/.test(failure) ? "OK" : "KO"}, masquage jeton : ${/<token>/.test(anomaly) ? "OK" : "KO"}`,
        ...problems,
      ].join("\n"),
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

// ---------------------------------------------------------------------------
// 7. Dashboards Grafana (JSON) et provisioning
// ---------------------------------------------------------------------------
{
  const dashFiles = listFiles(join(MON, "grafana", "dashboards"), ".json")
  const dsText = readFileSync(join(MON, "grafana", "provisioning", "datasources", "datasources.yml"), "utf8")
  const dsUids = new Set([...dsText.matchAll(/^\s+uid:\s*(\S+)/gm)].map((m) => m[1]))
  const problems = []
  const lines = []
  const uids = new Set()
  for (const f of dashFiles) {
    const rel = relative(ROOT, f)
    let d
    try {
      d = JSON.parse(readFileSync(f, "utf8"))
    } catch (e) {
      problems.push(`${rel} : JSON invalide (${e.message})`)
      continue
    }
    if (!d.uid || !d.title) problems.push(`${rel} : uid/title manquant`)
    if (uids.has(d.uid)) problems.push(`${rel} : uid duplique ${d.uid}`)
    uids.add(d.uid)
    const ids = new Set()
    for (const p of d.panels ?? []) {
      if (ids.has(p.id)) problems.push(`${rel} : id de panneau duplique ${p.id}`)
      ids.add(p.id)
      if (!p.gridPos) problems.push(`${rel} : panneau ${p.id} sans gridPos`)
      if (p.datasource?.uid && !dsUids.has(p.datasource.uid)) problems.push(`${rel} : datasource inconnue ${p.datasource.uid}`)
      for (const t of p.targets ?? []) {
        if (p.datasource?.type === "loki") {
          const sel = String(t.expr).match(/\{[^}]*\}/)?.[0] ?? ""
          if (/\b(ip_hash|user_ref|route)\s*=/.test(sel)) problems.push(`${rel} : panneau ${p.id} filtre un label non borne`)
          if (/by\s*\([^)]*\b(ip_hash|user_ref)\b/.test(t.expr)) problems.push(`${rel} : panneau ${p.id} agrege par donnee personnelle`)
        }
      }
    }
    lines.push(`${rel} : uid=${d.uid}, ${d.panels?.length ?? 0} panneaux`)
  }
  record(`Dashboards Grafana JSON (${dashFiles.length}) + datasources [${[...dsUids].join(", ")}]`, problems.length === 0 && dashFiles.length >= 4, [...lines, ...problems].join("\n"))
}

// ---------------------------------------------------------------------------
// 8. Verification de la stack demarree (--live)
// ---------------------------------------------------------------------------
if (LIVE) {
  const tryFetch = async (url, init) => {
    try {
      return await fetchText(url, init)
    } catch (e) {
      return { status: 0, body: String(e) }
    }
  }

  const t = await tryFetch("http://127.0.0.1:9090/api/v1/targets?state=active")
  if (t.status === 200) {
    const active = JSON.parse(t.body).data.activeTargets
    const down = active.filter((x) => x.health !== "up")
    record(
      `Prometheus : cibles UP (${active.length - down.length}/${active.length})`,
      down.length === 0,
      active.map((x) => `${x.health.toUpperCase().padEnd(7)} ${x.labels.job.padEnd(22)} ${x.labels.instance}${x.lastError ? `  (${x.lastError})` : ""}`).join("\n"),
    )
  } else record("Prometheus : cibles", false, `HTTP ${t.status} ${t.body}`)

  const q = async (expr) => JSON.parse((await tryFetch(`http://127.0.0.1:9090/api/v1/query?query=${encodeURIComponent(expr)}`)).body || "{}")?.data?.result ?? []
  const probes = await q('probe_success{job=~"blackbox-.+"}')
  record(
    "Sondes blackbox (probe_success)",
    probes.length > 0 && probes.every((s) => s.value[1] === "1"),
    probes.map((s) => `${s.value[1] === "1" ? "OK  " : "KO  "} ${s.metric.job} ${s.metric.instance}`).join("\n") || "aucune serie",
  )
  const durations = await q('probe_duration_seconds{job=~"blackbox-.+"}')
  record("Latence des sondes (probe_duration_seconds)", durations.length > 0, durations.map((s) => `${s.metric.job} : ${Number(s.value[1]).toFixed(4)} s`).join("\n"))
  const cad = await q('count by (name) (container_last_seen{name=~"tradingcampany-.+"})')
  record("cAdvisor : conteneurs nommes visibles", cad.length > 0, cad.map((s) => s.metric.name).join("\n") || "aucun conteneur nomme (limite Docker Desktop)", { warn: true })
  const alerts = await q("ALERTS")
  record("Prometheus : series ALERTS (Prometheus + ruler Loki)", true, alerts.map((s) => `${s.metric.alertname} ${s.metric.alertstate} severity=${s.metric.severity}`).join("\n") || "aucune")

  if (INJECT) {
    const nowNs = BigInt(Date.now()) * 1000000n
    const mk = (event, level, outcome, n) => ({
      stream: { service: "app", logger: "security", event, level, compose_project: "synthetic-test", synthetic: "true", environment: "engineering-local" },
      values: Array.from({ length: n }, (_, i) => [
        String(nowNs + BigInt(i) * 1000n),
        JSON.stringify({ ts: new Date().toISOString(), level, logger: "security", event, outcome, route: "/synthetic", ip_hash: "synthetic", user_ref: "synthetic", role: "anonymous", reason: "validate-monitoring" }),
      ]),
    })
    const push = await tryFetch("http://127.0.0.1:3100/loki/api/v1/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ streams: [mk("security.anomaly_detected", "error", "blocked", 1), mk("auth.login_failure", "warn", "failure", 12)] }),
    })
    record('Injection synthetique Loki (1 security.anomaly_detected + 12 auth.login_failure, label synthetic="true")', push.status === 204, `HTTP ${push.status} ${push.body}`)
    const wanted = ["SecurityAnomalyDetected", "SecurityLoginFailureBurst"]
    let ruler = []
    let amAlerts = []
    let promAlerts = []
    for (let i = 0; i < 40; i++) {
      await sleep(5000)
      try {
        ruler = JSON.parse((await tryFetch("http://127.0.0.1:3100/prometheus/api/v1/rules")).body).data.groups.flatMap((g) => g.rules).filter((r) => wanted.includes(r.name))
        amAlerts = JSON.parse((await tryFetch("http://127.0.0.1:9093/api/v2/alerts")).body).filter((a) => wanted.includes(a.labels.alertname))
        promAlerts = await q('ALERTS{category="security", alertstate="firing"}')
      } catch {}
      if (amAlerts.length >= wanted.length && promAlerts.length >= wanted.length) break
    }
    record(
      "Chaine securite : ruler Loki -> Alertmanager -> Prometheus (ALERTS via remote_write)",
      amAlerts.length >= wanted.length,
      [
        ...ruler.map((r) => `ruler   ${r.name} : ${r.state}`),
        ...amAlerts.map((a) => `AM      ${a.labels.alertname} [${a.status.state}] severity=${a.labels.severity} -> ${a.receivers.map((r) => r.name).join(",")}`),
        ...promAlerts.map((s) => `ALERTS  ${s.metric.alertname} ${s.metric.alertstate}`),
      ].join("\n"),
    )
  }

  const lbl = await tryFetch("http://127.0.0.1:3100/loki/api/v1/labels")
  record("Loki : labels indexes (cardinalite bornee)", lbl.status === 200, lbl.body)
  const now = Date.now() * 1e6
  const dayAgo = now - 86400e9

  // Pipeline vs silence app : un FAIL 1h etait trompeur quand Alloy/Loki sont sains
  // mais l'app n'ecrit plus sur stdout (ex. idle apres boot). On separe les deux.
  const alloyMetrics = await tryFetch("http://127.0.0.1:12345/metrics")
  const alloyBody = alloyMetrics.body || ""
  const parseCounter = (name) => {
    const m = alloyBody.match(new RegExp(`^${name}\\{[^}]*\\}\\s+(\\d+(?:\\.\\d+)?)`, "m"))
    return m ? Number(m[1]) : null
  }
  const entriesSent = parseCounter("loki_source_docker_target_entries_total")
  const writeSent = parseCounter("loki_write_sent_entries_total")
  const writeDropped = ["ingester_error", "line_too_long", "rate_limited", "stream_limited"].reduce((n, reason) => {
    const m = alloyBody.match(new RegExp(`^loki_write_dropped_entries_total\\{[^}]*reason="${reason}"[^}]*\\}\\s+(\\d+)`, "m"))
    return n + (m ? Number(m[1]) : 0)
  }, 0)
  const alloyComponents = await tryFetch("http://127.0.0.1:12345/api/v0/web/components")
  let discoveryOk = false
  let sourceOk = false
  try {
    const comps = JSON.parse(alloyComponents.body)
    const healthOf = (id) => comps.find((c) => c.localID === id)?.health?.state
    discoveryOk = healthOf("discovery.docker.engineering") === "healthy"
    sourceOk = healthOf("loki.source.docker.engineering") === "healthy"
  } catch {}
  const cpVals = await tryFetch("http://127.0.0.1:3100/loki/api/v1/label/compose_project/values")
  let composeProjects = []
  try {
    composeProjects = JSON.parse(cpVals.body).data ?? []
  } catch {}
  const series = await tryFetch(
    `http://127.0.0.1:3100/loki/api/v1/series?match%5B%5D=${encodeURIComponent('{compose_project="tradingcampany-engineering"}')}&start=${dayAgo}&end=${now}`,
  )
  let seriesData = []
  try {
    seriesData = JSON.parse(series.body).data ?? []
  } catch {}
  const pipelineOk =
    alloyMetrics.status === 200 &&
    discoveryOk &&
    sourceOk &&
    writeDropped === 0 &&
    (entriesSent ?? 0) > 0 &&
    (writeSent ?? 0) > 0 &&
    composeProjects.includes("tradingcampany-engineering") &&
    seriesData.length > 0
  record(
    'Pipeline Loki/Alloy sain (discovery compose_project=tradingcampany-engineering, ingest historique, 0 drop)',
    pipelineOk,
    [
      `Alloy discovery.docker.engineering : ${discoveryOk ? "healthy" : "KO"}`,
      `Alloy loki.source.docker.engineering : ${sourceOk ? "healthy" : "KO"}`,
      `entries docker→Alloy : ${entriesSent}, write→Loki : ${writeSent}, drops : ${writeDropped}`,
      `label compose_project values : ${composeProjects.join(", ") || "(vide)"}`,
      `series 24h tradingcampany-engineering : ${seriesData.length} flux`,
      ...seriesData.slice(0, 6).map((s) => `  ${s.container || "?"} / ${s.service || "?"} / ${s.stream || "?"}`),
    ].join("\n"),
  )

  const lq = await tryFetch(`http://127.0.0.1:3100/loki/api/v1/query_range?limit=5&direction=backward&start=${now - 3600e9}&end=${now}&query=${encodeURIComponent('{compose_project="tradingcampany-engineering"}')}`)
  let streams = []
  try {
    streams = JSON.parse(lq.body).data.result
  } catch {}
  record(
    'App logging actif (LogQL {compose_project="tradingcampany-engineering"}, 1h) — sonde separee, silence app ≠ pipeline KO',
    streams.length > 0,
    streams.map((s) => `${JSON.stringify(s.stream)} : ${s.values.length} ligne(s)`).join("\n") ||
      "aucune ligne dans la fenetre 1h (app idle ou heartbeat /api/health non branche ; pipeline evalue separement)",
    { warn: true },
  )
  const lr = await tryFetch("http://127.0.0.1:3100/prometheus/api/v1/rules")
  try {
    const groups = JSON.parse(lr.body).data.groups
    record("Loki ruler : regles chargees", groups.length > 0, groups.map((g) => `${g.name} : ${g.rules.map((r) => `${r.name}=${r.health}/${r.state ?? "rec"}`).join(", ")}`).join("\n"))
  } catch {
    record("Loki ruler : regles chargees", false, lr.body.slice(0, 300))
  }

  const am = await tryFetch("http://127.0.0.1:9093/api/v2/alerts")
  try {
    const list = JSON.parse(am.body)
    record("Alertmanager : alertes recues (/api/v2/alerts)", list.length > 0, list.map((a) => `${a.labels.alertname} [${a.status.state}] -> ${a.receivers.map((r) => r.name).join(",")}`).join("\n"))
  } catch {
    record("Alertmanager : alertes recues", false, am.body.slice(0, 300))
  }

  const gh = await tryFetch("http://127.0.0.1:3005/api/health")
  record("Grafana : /api/health", gh.status === 200, gh.body)
  const anon = await tryFetch("http://127.0.0.1:3005/api/search")
  record("Grafana : acces anonyme refuse (/api/search sans identifiants)", anon.status === 401, `HTTP ${anon.status}`)
  const envFile = join(MON, ".env.monitoring.local")
  if (existsSync(envFile)) {
    const env = Object.fromEntries(readFileSync(envFile, "utf8").split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]))
    const auth = { Authorization: `Basic ${Buffer.from(`${env.GRAFANA_ADMIN_USER}:${env.GRAFANA_ADMIN_PASSWORD}`).toString("base64")}` }
    const s = await tryFetch("http://127.0.0.1:3005/api/search?type=dash-db", { headers: auth })
    try {
      const dashboards = JSON.parse(s.body)
      record("Grafana : dashboards provisionnes", dashboards.length >= 4, dashboards.map((d) => `${d.uid} : ${d.title} (dossier ${d.folderTitle ?? "-"})`).join("\n"))
    } catch {
      record("Grafana : dashboards provisionnes", false, `HTTP ${s.status}`)
    }
    const ds = await tryFetch("http://127.0.0.1:3005/api/datasources", { headers: auth })
    const health = []
    for (const d of JSON.parse(ds.body || "[]")) {
      if (d.type === "alertmanager") {
        // Ce type de datasource n'implemente pas /health : test via le proxy Grafana.
        const p = await tryFetch(`http://127.0.0.1:3005/api/datasources/proxy/uid/${d.uid}/api/v2/status`, { headers: auth })
        let msg = ""
        try {
          msg = `cluster=${JSON.parse(p.body).cluster?.status} version=${JSON.parse(p.body).versionInfo?.version}`
        } catch {}
        health.push({ ok: p.status === 200, line: `${d.name} (${d.type}) : proxy /api/v2/status HTTP ${p.status} ${msg}` })
        continue
      }
      const h = await tryFetch(`http://127.0.0.1:3005/api/datasources/uid/${d.uid}/health`, { headers: auth })
      let msg = ""
      try {
        msg = JSON.parse(h.body).message ?? ""
      } catch {}
      health.push({ ok: h.status === 200, line: `${d.name} (${d.type}) : HTTP ${h.status} ${msg}` })
    }
    record("Grafana : sante des datasources", health.length >= 3 && health.every((h) => h.ok), health.map((h) => h.line).join("\n"))
  } else {
    record("Grafana : dashboards provisionnes", false, "monitoring/.env.monitoring.local absent : impossible de s'authentifier", { warn: true })
  }
}

// ---------------------------------------------------------------------------
const failed = results.filter((r) => r.status === "FAIL")
const warned = results.filter((r) => r.status === "WARN")
console.log(`\n=== Resume : ${results.length - failed.length - warned.length} PASS, ${warned.length} WARN, ${failed.length} FAIL ===`)
for (const r of results) console.log(`  ${r.status}  ${r.name}`)
process.exit(failed.length ? 1 : 0)
