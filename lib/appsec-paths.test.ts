import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { safeBlobPath, safeInternalPath, safeUploadFilename } from "./appsec-paths"

describe("AppSec — redirections ouvertes (callbackUrl / next / returnTo)", () => {
  const fallback = "/admin"

  it("refuse les URL externes et les variantes contournant « // »", () => {
    for (const payload of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "\\\\evil.example",
      "/\t/evil.example",
      "/\n/evil.example",
      " //evil.example",
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "evil.example",
      "",
    ]) {
      assert.equal(safeInternalPath(payload, fallback), fallback, `accepté à tort : ${JSON.stringify(payload)}`)
    }
  })

  it("refuse les types inattendus", () => {
    assert.equal(safeInternalPath(null, fallback), fallback)
    assert.equal(safeInternalPath(["/admin"], fallback), fallback)
  })

  it("conserve un chemin interne avec requête et ancre", () => {
    assert.equal(safeInternalPath("/admin/trading?tab=1#top", fallback), "/admin/trading?tab=1#top")
    assert.equal(safeInternalPath("/amen/dashboard", fallback), "/amen/dashboard")
  })

  it("un chemin encodé reste un chemin de la même origine", () => {
    const out = safeInternalPath("/%2F%2Fevil.example", fallback)
    assert.ok(out.startsWith("/") && !out.startsWith("//"))
  })
})

describe("AppSec — path traversal dans les clés Blob", () => {
  it("garde la clé sous le préfixe malgré « .. » et les antislashs", () => {
    assert.equal(safeBlobPath("AMEN_PRIV", "../../TRADING_ENT/facture.pdf"), "AMEN_PRIV/TRADING_ENT/facture.pdf")
    assert.equal(safeBlobPath("AMEN_PRIV", "..\\..\\secret.pdf"), "AMEN_PRIV/secret.pdf")
    assert.equal(safeBlobPath("TRADING_PRIV/u1/", "./../x.pdf"), "TRADING_PRIV/u1/x.pdf")
    assert.ok(!safeBlobPath("A", "/etc/passwd").includes(".."))
    assert.equal(safeBlobPath("A", "/etc/passwd"), "A/etc/passwd")
  })

  it("préserve les sous-dossiers voulus par le serveur", () => {
    assert.equal(safeBlobPath(undefined, "vehicle-versions/123-fiche.pdf"), "vehicle-versions/123-fiche.pdf")
    assert.equal(safeBlobPath("TRADING_ENT/vehicles", "vehicle-image-1.webp"), "TRADING_ENT/vehicles/vehicle-image-1.webp")
  })

  it("retire caractères de contrôle et caractères réservés du nom", () => {
    const out = safeBlobPath("A", "fac\u0000ture\r\n<x>.pdf")
    assert.doesNotMatch(out, /[\u0000-\u001f<>]/)
    assert.ok(out.startsWith("A/"))
  })

  it("donne un nom par défaut si le nom client est vide ou ne contient que des points", () => {
    assert.equal(safeUploadFilename(""), "fichier")
    assert.equal(safeUploadFilename(".."), "fichier")
    assert.equal(safeUploadFilename("../../.htaccess"), "htaccess")
    assert.equal(safeBlobPath("A", ".."), "A/fichier")
  })

  it("borne la longueur du nom", () => {
    assert.ok(safeUploadFilename("a".repeat(1000) + ".pdf").length <= 180)
  })
})
