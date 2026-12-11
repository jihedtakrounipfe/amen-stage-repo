/**
 * Garde-fous du scan OWASP ZAP passif (scripts/run-zap-passive.mjs).
 * Le module n'importe rien : le script le charge directement avec Node 24.
 */

export const ZAP_DEFAULT_IMAGE = "ghcr.io/zaproxy/zaproxy:stable"
export const ZAP_DEFAULT_TARGET = "http://host.docker.internal:3000"
export const ZAP_DEFAULT_OUT_DIR = "security/zap/reports"
export const ZAP_DEFAULT_RULES = "security/zap/zap-baseline.conf"
export const ZAP_DEFAULT_PLAN = "security/zap/zap-passive-plan.yaml"

const ALLOWED_HOSTS = new Set(["localhost", "127.0.0.1", "host.docker.internal", "[::1]"])
const SPIDER_MINUTES = { min: 1, max: 3, fallback: 1 }
const TOTAL_MINUTES = { min: 5, max: 30, fallback: 15 }

export type RiskLevel = "high" | "medium" | "low" | "info"
export type FailOn = RiskLevel | "none"
export type RuleAction = "IGNORE" | "INFO" | "WARN" | "FAIL"

const RISKS: RiskLevel[] = ["high", "medium", "low", "info"]
const FAIL_ON: FailOn[] = ["none", ...RISKS]
const RISK_BY_CODE: Record<string, RiskLevel> = { "3": "high", "2": "medium", "1": "low", "0": "info" }

export function isAllowedZapHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return ALLOWED_HOSTS.has(host) || host.endsWith(".localhost")
}

/** Refuse toute cible qui n'est pas l'app locale (pas de scan d'un site tiers). */
export function assertLocalZapTarget(raw: string): URL {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error(`Cible ZAP invalide : ${raw}`)
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`Protocole refuse pour la cible ZAP : ${url.protocol}`)
  }
  if (url.username || url.password) {
    throw new Error("La cible ZAP ne doit pas contenir d'identifiants")
  }
  if (!isAllowedZapHost(url.hostname)) {
    throw new Error(`Cible ZAP non locale refusee : ${url.hostname}`)
  }
  return url
}

function boundedMinutes(raw: string | undefined, bounds: { min: number; max: number; fallback: number }) {
  if (raw === undefined || raw === "") return bounds.fallback
  const value = Number(raw)
  if (!Number.isInteger(value) || value < bounds.min || value > bounds.max) {
    throw new Error(`Duree hors bornes (${bounds.min}-${bounds.max} minutes) : ${raw}`)
  }
  return value
}

/**
 * En-tete Host envoye par ZAP. L'app route selon l'hote : sans reecriture,
 * host.docker.internal ne correspond a aucun site et `/` repond 404.
 */
export function assertLocalHostHeader(raw: string): string {
  const value = raw.trim().toLowerCase()
  if (!/^[a-z0-9.-]+(:\d{1,5})?$/.test(value)) throw new Error(`En-tete Host invalide : ${raw}`)
  if (!isAllowedZapHost(value.split(":")[0])) throw new Error(`En-tete Host non local refuse : ${raw}`)
  return value
}

export type ZapOptions = {
  target: URL
  hostHeader: string
  image: string
  outDir: string
  rules: string
  plan: string
  spiderMinutes: number
  totalMinutes: number
  failOn: FailOn
}

function readFlag(argv: string[], name: string): string | undefined {
  const prefix = `--${name}=`
  const inline = argv.find((arg) => arg.startsWith(prefix))
  if (inline) return inline.slice(prefix.length)
  const index = argv.indexOf(`--${name}`)
  if (index !== -1 && index + 1 < argv.length) return argv[index + 1]
  return undefined
}

export function parseZapOptions(argv: string[], env: Record<string, string | undefined>): ZapOptions {
  const failOn = (readFlag(argv, "fail-on") ?? env.ZAP_FAIL_ON ?? "high").toLowerCase() as FailOn
  if (!FAIL_ON.includes(failOn)) {
    throw new Error(`--fail-on doit valoir ${FAIL_ON.join(", ")}`)
  }
  const spiderMinutes = boundedMinutes(readFlag(argv, "spider-minutes") ?? env.ZAP_SPIDER_MINUTES, SPIDER_MINUTES)
  const totalMinutes = boundedMinutes(readFlag(argv, "max-minutes") ?? env.ZAP_MAX_MINUTES, TOTAL_MINUTES)
  if (totalMinutes <= spiderMinutes) {
    throw new Error("--max-minutes doit depasser --spider-minutes")
  }
  return {
    target: assertLocalZapTarget(readFlag(argv, "target") ?? env.ZAP_TARGET ?? ZAP_DEFAULT_TARGET),
    hostHeader: assertLocalHostHeader(readFlag(argv, "host-header") ?? env.ZAP_HOST_HEADER ?? "localhost:3000"),
    image: readFlag(argv, "image") ?? env.ZAP_IMAGE ?? ZAP_DEFAULT_IMAGE,
    outDir: readFlag(argv, "out") ?? env.ZAP_OUT_DIR ?? ZAP_DEFAULT_OUT_DIR,
    rules: readFlag(argv, "rules") ?? env.ZAP_RULES ?? ZAP_DEFAULT_RULES,
    plan: readFlag(argv, "plan") ?? env.ZAP_PLAN ?? ZAP_DEFAULT_PLAN,
    spiderMinutes,
    totalMinutes,
    failOn,
  }
}

const PASSIVE_JOBS = new Set(["replacer", "passiveScan-config", "requestor", "spider", "passiveScan-wait", "report"])
const PASSIVE_WAIT_MINUTES = 5
const STARTUP_MINUTES = 2

/**
 * Verifie que le plan d'automatisation reste passif : seuls les jobs listes
 * sont acceptes et le spider ne soumet aucun formulaire.
 */
export function assertPassivePlan(text: string): string[] {
  const jobs = [...text.matchAll(/^\s*-\s*type:\s*([\w-]+)\s*$/gm)].map((match) => match[1])
  if (jobs.length === 0) throw new Error("Plan ZAP sans job")
  const refused = jobs.filter((job) => !PASSIVE_JOBS.has(job))
  if (refused.length > 0) throw new Error(`Jobs ZAP non passifs refuses : ${refused.join(", ")}`)
  if (/^\s*(processForm|postForm):\s*true\s*$/m.test(text)) {
    throw new Error("Le spider ZAP ne doit pas soumettre de formulaires")
  }
  const spiders = jobs.filter((job) => job === "spider").length
  const forms = [...text.matchAll(/^\s*postForm:\s*false\s*$/gm)].length
  if (forms < spiders) throw new Error("Chaque spider ZAP doit fixer postForm: false")
  return jobs
}

/**
 * Remplace ${ZAP_TARGET}, ${ZAP_HOST_HEADER} et ${ZAP_SPIDER_MINUTES} dans le plan.
 * ZAP refuse une variable dans un champ entier : le plan est donc rendu avant le lancement.
 */
export function renderZapPlan(text: string, options: ZapOptions): string {
  const values: Record<string, string> = {
    ZAP_TARGET: options.target.toString().replace(/\/$/, ""),
    ZAP_HOST_HEADER: options.hostHeader,
    ZAP_SPIDER_MINUTES: String(options.spiderMinutes),
  }
  return text.replace(/\$\{([A-Z_]+)\}/g, (_, name: string) => {
    if (!(name in values)) throw new Error(`Variable inconnue dans le plan ZAP : ${name}`)
    return values[name]
  })
}

/** Duree minimale pour que chaque spider et l'attente passive tiennent dans --max-minutes. */
export function minimumZapMinutes(jobs: string[], spiderMinutes: number): number {
  const spiders = jobs.filter((job) => job === "spider").length
  return spiders * spiderMinutes + PASSIVE_WAIT_MINUTES + STARTUP_MINUTES
}

/**
 * Arguments `docker run` : ZAP execute le plan passif rendu dans /zap/wrk.
 * -addonupdate et pscanrulesBeta donnent les memes regles passives que zap-baseline.py.
 */
export function zapDockerArgs(
  options: ZapOptions,
  mounts: { workDir: string; containerName: string },
): string[] {
  return [
    "run",
    "--rm",
    "--name",
    mounts.containerName,
    "--add-host=host.docker.internal:host-gateway",
    "-v",
    `${mounts.workDir}:/zap/wrk:rw`,
    options.image,
    "zap.sh",
    "-cmd",
    "-addonupdate",
    "-addoninstall",
    "pscanrulesBeta",
    "-autorun",
    "/zap/wrk/zap-passive-plan.yaml",
  ]
}

export type ZapRule = { id: string; action: RuleAction; reason: string }

/** Lit le fichier de regles au format zap-baseline (id<TAB>action<TAB>raison). */
export function parseZapRules(text: string): Map<string, ZapRule> {
  const rules = new Map<string, ZapRule>()
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#")) continue
    const [id, action, ...rest] = trimmed.split("\t").map((part) => part.trim())
    if (!/^\d+$/.test(id ?? "")) throw new Error(`Identifiant de regle ZAP invalide : ${line}`)
    if (!["IGNORE", "INFO", "WARN", "FAIL"].includes(action ?? "")) {
      throw new Error(`Action de regle ZAP invalide : ${line}`)
    }
    const reason = rest.join(" ").trim()
    if ((action === "IGNORE" || action === "INFO") && reason.length < 10) {
      throw new Error(`La regle ${id} est declassee sans justification`)
    }
    rules.set(id, { id, action: action as RuleAction, reason })
  }
  return rules
}

export type ZapAlert = {
  pluginId: string
  name: string
  risk: RiskLevel
  instances: number
  action: RuleAction | "DEFAULT"
}

export type ZapSummary = {
  alertUrls: number
  raw: Record<RiskLevel, number>
  effective: Record<RiskLevel, number>
  alerts: ZapAlert[]
}

type ZapJson = {
  site?: Array<{ alerts?: Array<{ pluginid?: string; name?: string; alert?: string; riskcode?: string; count?: string; instances?: Array<{ uri?: string }> }> }>
}

function emptyCounts(): Record<RiskLevel, number> {
  return { high: 0, medium: 0, low: 0, info: 0 }
}

/**
 * Compte les alertes par niveau. `raw` reprend le rapport ZAP tel quel ;
 * `effective` retire les regles IGNORE et classe les regles INFO en info.
 */
export function summarizeZapReport(report: ZapJson, rules: Map<string, ZapRule>): ZapSummary {
  const raw = emptyCounts()
  const effective = emptyCounts()
  const alerts: ZapAlert[] = []
  const urls = new Set<string>()
  for (const site of report.site ?? []) {
    for (const item of site.alerts ?? []) {
      const risk = RISK_BY_CODE[String(item.riskcode)] ?? "info"
      const pluginId = String(item.pluginid ?? "")
      const rule = rules.get(pluginId)
      const action = rule?.action ?? "DEFAULT"
      for (const instance of item.instances ?? []) if (instance.uri) urls.add(instance.uri)
      raw[risk] += 1
      if (action !== "IGNORE") effective[action === "INFO" ? "info" : risk] += 1
      alerts.push({
        pluginId,
        name: item.name ?? item.alert ?? pluginId,
        risk,
        instances: Number(item.count ?? item.instances?.length ?? 0),
        action,
      })
    }
  }
  alerts.sort((a, b) => RISKS.indexOf(a.risk) - RISKS.indexOf(b.risk) || a.pluginId.localeCompare(b.pluginId))
  return { alertUrls: urls.size, raw, effective, alerts }
}

/**
 * URLs trouvees par les spiders (cumul des jobs, hors portee incluses),
 * lues dans la sortie du plan ZAP, par exemple « Job spider-shop found 2,195 URLs ».
 */
export function spideredUrlCount(output: string): number | null {
  const counts = [...output.matchAll(/Job [\w-]+ found ([\d,]+) URLs/g)].map((match) =>
    Number(match[1].replace(/,/g, "")),
  )
  return counts.length > 0 ? counts.reduce((sum, count) => sum + count, 0) : null
}

/**
 * 0 si aucune alerte effective n'atteint le seuil, 1 sinon.
 * Une regle FAIL echoue quel que soit le seuil, sauf avec --fail-on none.
 */
export function zapExitCode(summary: ZapSummary, failOn: FailOn): number {
  if (failOn === "none") return 0
  if (summary.alerts.some((alert) => alert.action === "FAIL")) return 1
  const threshold = RISKS.indexOf(failOn)
  const blocking = RISKS.slice(0, threshold + 1).some((risk) => summary.effective[risk] > 0)
  return blocking ? 1 : 0
}
