import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import {
  assertLocalHostHeader,
  assertLocalZapTarget,
  assertPassivePlan,
  minimumZapMinutes,
  parseZapOptions,
  parseZapRules,
  renderZapPlan,
  spideredUrlCount,
  summarizeZapReport,
  zapDockerArgs,
  zapExitCode,
} from "./security-config"

const planText = readFileSync(new URL("../security/zap/zap-passive-plan.yaml", import.meta.url), "utf8")
const rulesText = readFileSync(new URL("../security/zap/zap-baseline.conf", import.meta.url), "utf8")

test("la cible ZAP accepte uniquement l'app locale", () => {
  for (const url of [
    "http://localhost:3000",
    "http://127.0.0.1:3000/trading",
    "http://host.docker.internal:3000",
    "http://shop.localhost:3000",
    "http://[::1]:3000",
  ]) {
    assert.doesNotThrow(() => assertLocalZapTarget(url), url)
  }
  for (const url of [
    "https://tritonismotors.com",
    "https://amenglobal.tn",
    "http://localhost.evil.com",
    "http://127.0.0.1.nip.io:3000",
    "http://10.0.0.5:3000",
    "http://user:secret@localhost:3000",
    "file:///etc/passwd",
    "ftp://localhost",
    "pas une url",
  ]) {
    assert.throws(() => assertLocalZapTarget(url), undefined, url)
  }
})

test("l'en-tete Host reecrit reste local", () => {
  assert.equal(assertLocalHostHeader("LocalHost:3000"), "localhost:3000")
  assert.equal(assertLocalHostHeader("shop.localhost:3000"), "shop.localhost:3000")
  assert.throws(() => assertLocalHostHeader("tritonismotors.com"))
  assert.throws(() => assertLocalHostHeader("localhost:3000\r\nX-Test: 1"))
})

test("les options du scan sont bornees", () => {
  const defaults = parseZapOptions([], {})
  assert.equal(defaults.target.hostname, "host.docker.internal")
  assert.equal(defaults.hostHeader, "localhost:3000")
  assert.equal(defaults.failOn, "high")
  assert.equal(defaults.spiderMinutes, 1)
  assert.equal(defaults.totalMinutes, 15)

  const custom = parseZapOptions(["--target=http://127.0.0.1:3000", "--fail-on", "medium", "--max-minutes", "20"], {})
  assert.equal(custom.target.hostname, "127.0.0.1")
  assert.equal(custom.failOn, "medium")
  assert.equal(custom.totalMinutes, 20)

  assert.equal(parseZapOptions([], { ZAP_FAIL_ON: "none" }).failOn, "none")
  assert.throws(() => parseZapOptions(["--target", "https://example.com"], {}))
  assert.throws(() => parseZapOptions([], { ZAP_TARGET: "https://example.com" }))
  assert.throws(() => parseZapOptions(["--fail-on", "critical"], {}))
  assert.throws(() => parseZapOptions(["--spider-minutes", "0"], {}))
  assert.throws(() => parseZapOptions(["--max-minutes", "120"], {}))
  assert.throws(() => parseZapOptions(["--spider-minutes", "1.5"], {}))
})

test("le plan du depot est passif et tient dans la duree par defaut", () => {
  const options = parseZapOptions([], {})
  const rendered = renderZapPlan(planText, options)
  assert.equal(rendered.includes("${"), false)
  assert.match(rendered, /url: http:\/\/host\.docker\.internal:3000\/trading/)
  assert.match(rendered, /replacementString: localhost:3000/)
  const jobs = assertPassivePlan(rendered)
  assert.ok(jobs.includes("spider"))
  assert.ok(jobs.includes("passiveScan-wait"))
  assert.ok(minimumZapMinutes(jobs, options.spiderMinutes) <= options.totalMinutes)
})

test("un plan actif ou qui soumet des formulaires est refuse", () => {
  assert.throws(() => assertPassivePlan(`${planText}\n  - type: activeScan\n`), /activeScan/)
  assert.throws(() => assertPassivePlan(`${planText}\n  - type: spiderAjax\n`), /spiderAjax/)
  assert.throws(() => assertPassivePlan(planText.replace("postForm: false", "postForm: true")), /formulaires/)
  assert.throws(() => assertPassivePlan("jobs:\n  - type: spider\n    parameters:\n      maxDuration: 1\n"), /postForm/)
  assert.throws(() => assertPassivePlan("env: {}\n"), /sans job/)
  assert.throws(() => renderZapPlan("url: ${SECRET}", parseZapOptions([], {})), /SECRET/)
})

test("la commande Docker lance le plan sans scan actif", () => {
  const args = zapDockerArgs(parseZapOptions([], {}), { workDir: "C:\\tmp\\zap", containerName: "tc-zap" })
  assert.deepEqual(args.slice(0, 4), ["run", "--rm", "--name", "tc-zap"])
  assert.ok(args.includes("C:\\tmp\\zap:/zap/wrk:rw"))
  assert.ok(args.includes("-autorun"))
  assert.equal(args.at(-1), "/zap/wrk/zap-passive-plan.yaml")
  assert.equal(args.some((arg) => /zap-full-scan|zap-api-scan|activeScan/.test(arg)), false)
})

test("le fichier de regles du depot est valide et justifie", () => {
  const rules = parseZapRules(rulesText)
  assert.equal(rules.get("10038")?.action, "FAIL")
  assert.equal(rules.get("10020")?.action, "FAIL")
  assert.equal(rules.get("10037")?.action, "FAIL")
  for (const rule of rules.values()) {
    if (rule.action === "IGNORE" || rule.action === "INFO") assert.ok(rule.reason.length >= 10, rule.id)
  }
  assert.throws(() => parseZapRules("10038\tIGNORE\t"), /justification/)
  assert.throws(() => parseZapRules("abc\tWARN\tx"), /Identifiant/)
  assert.throws(() => parseZapRules("10038\tSKIP\traison suffisante"), /Action/)
})

const report = {
  site: [
    {
      alerts: [
        { pluginid: "10038", name: "CSP Header Not Set", riskcode: "2", count: "3", instances: [{ uri: "http://localhost:3000/" }] },
        { pluginid: "10027", name: "Suspicious Comments", riskcode: "1", count: "4", instances: [{ uri: "http://localhost:3000/a.js" }] },
        { pluginid: "10096", name: "Timestamp", riskcode: "1", count: "1", instances: [{ uri: "http://localhost:3000/" }] },
        { pluginid: "10109", name: "Modern Web Application", riskcode: "0", count: "1", instances: [] },
      ],
    },
  ],
}

test("la synthese compte les alertes brutes et apres regles", () => {
  const rules = parseZapRules(
    [
      "10038\tWARN\t(CSP)",
      "10027\tINFO\tcommentaires de bundles minifies",
      "10096\tIGNORE\tidentifiants de build Next.js",
    ].join("\n"),
  )
  const summary = summarizeZapReport(report, rules)
  assert.deepEqual(summary.raw, { high: 0, medium: 1, low: 2, info: 1 })
  assert.deepEqual(summary.effective, { high: 0, medium: 1, low: 0, info: 2 })
  assert.equal(summary.alertUrls, 2)
  assert.equal(summary.alerts[0].pluginId, "10038")
  assert.equal(zapExitCode(summary, "high"), 0)
  assert.equal(zapExitCode(summary, "medium"), 1)
  assert.equal(zapExitCode(summary, "none"), 0)
})

test("une regle FAIL fait echouer le scan quel que soit le seuil, sauf none", () => {
  const summary = summarizeZapReport(report, parseZapRules("10109\tFAIL\t(Modern)"))
  assert.equal(zapExitCode(summary, "high"), 1)
  assert.equal(zapExitCode(summary, "none"), 0)
})

test("le nombre d'URLs explorees est lu dans la sortie ZAP", () => {
  assert.equal(spideredUrlCount("Job spider-a found 74 URLs\nJob spider-b found 2,372 URLs"), 2446)
  assert.equal(spideredUrlCount("rien"), null)
})
