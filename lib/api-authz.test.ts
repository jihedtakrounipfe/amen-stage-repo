import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  apiAccessDecision,
  apiDecisionMessage,
  apiDecisionStatus,
  assignableRoleIds,
  canManageAccount,
  canManageRole,
  isPermissionKeyForUnit,
  isStaffRole,
  permissionsOfUnit,
  resolvePermissionKey,
} from "./api-authz"
import { decideDocumentDownload } from "./document-download-access"
import { decideShareDownload } from "./share-download"

type Actor = "ANONYME" | "CLIENT" | "AGENT" | "ADMIN"

const ACTORS: Actor[] = ["ANONYME", "CLIENT", "AGENT", "ADMIN"]

function userOf(actor: Actor) {
  return actor === "ANONYME" ? null : { id: `id-${actor.toLowerCase()}`, role: actor }
}

describe("matrice rôle × route du back-office", () => {
  // Routes d'export Word, liste des utilisateurs, dépôt de pièces de workflow.
  const expected: Record<Actor, { withPermission: string; withoutPermission: string }> = {
    ANONYME: { withPermission: "unauthenticated", withoutPermission: "unauthenticated" },
    CLIENT: { withPermission: "forbidden", withoutPermission: "forbidden" },
    AGENT: { withPermission: "allow", withoutPermission: "forbidden" },
    ADMIN: { withPermission: "allow", withoutPermission: "forbidden" },
  }

  for (const actor of ACTORS) {
    it(`${actor} : décision attendue avec et sans permission fine`, () => {
      const user = userOf(actor)
      assert.equal(apiAccessDecision({ user, staffOnly: true, permitted: true }), expected[actor].withPermission)
      assert.equal(apiAccessDecision({ user, staffOnly: true, permitted: false }), expected[actor].withoutPermission)
    })
  }

  it("un CLIENT à qui l'on aurait donné une permission back-office reste refusé", () => {
    assert.equal(apiAccessDecision({ user: { id: "c", role: "CLIENT" }, staffOnly: true, permitted: true }), "forbidden")
  })

  it("un rôle inconnu, vide ou en casse différente n'est pas un rôle équipe", () => {
    for (const role of ["", "admin", "Agent", "SUPER_ADMIN", null, undefined]) {
      assert.equal(isStaffRole(role), false)
      assert.equal(apiAccessDecision({ user: { id: "x", role }, staffOnly: true }), "forbidden")
    }
  })

  it("une session sans identifiant est traitée comme anonyme", () => {
    assert.equal(apiAccessDecision({ user: { id: "", role: "ADMIN" }, staffOnly: true }), "unauthenticated")
  })

  it("les refus donnent 401 ou 403 et un message sans détail interne", () => {
    assert.equal(apiDecisionStatus("unauthenticated"), 401)
    assert.equal(apiDecisionStatus("forbidden"), 403)
    for (const decision of ["unauthenticated", "forbidden"] as const) {
      assert.match(apiDecisionMessage(decision), /^(Non authentifié|Accès refusé)$/)
    }
  })

  it("une route sans exigence équipe accepte toute session", () => {
    assert.equal(apiAccessDecision({ user: { id: "c", role: "CLIENT" }, staffOnly: false }), "allow")
    assert.equal(apiAccessDecision({ user: null, staffOnly: false }), "unauthenticated")
  })
})

describe("IDOR sur les documents et les partages", () => {
  const privateOfOwner = { userId: "id-owner", visibility: "PRIVATE" as const, folderId: null }

  for (const actor of ACTORS) {
    it(`${actor} ne lit pas le document PRIVATE d'un autre`, () => {
      const decision = decideDocumentDownload({ user: userOf(actor), document: privateOfOwner, folderReadable: true })
      assert.equal(decision, actor === "ANONYME" ? "unauthenticated" : "not-found")
    })
  }

  it("un document de dossier non lisible est introuvable même pour ADMIN", () => {
    assert.equal(
      decideDocumentDownload({
        user: { id: "a", role: "ADMIN" },
        document: { userId: "o", visibility: "COMPANY", folderId: "f" },
        folderReadable: false,
      }),
      "not-found",
    )
  })

  it("un jeton de partage expiré, épuisé, non public ou verrouillé est refusé", () => {
    const now = new Date("2026-12-03T00:00:00.000Z")
    const base = { found: true, isPublic: true, hasPassword: false, unlocked: false, expiresAt: null, downloadLimit: null, downloadCount: 0, hasFile: true }
    assert.equal(decideShareDownload({ ...base, expiresAt: new Date(now.getTime() - 1) }, now), "deny")
    assert.equal(decideShareDownload({ ...base, downloadLimit: 0 }, now), "deny")
    assert.equal(decideShareDownload({ ...base, isPublic: false }, now), "deny")
    assert.equal(decideShareDownload({ ...base, hasPassword: true }, now), "deny")
    assert.equal(decideShareDownload({ ...base, found: false }, now), "deny")
  })
})

describe("RBAC : pas d'élévation entre unités", () => {
  const amenRole = { businessUnit: "AMEN", isSystem: false }
  const tradingRole = { businessUnit: "TRADING", isSystem: false }
  const superAdmin = { businessUnit: null, isSystem: true }
  const globalCustom = { businessUnit: null, isSystem: false }

  it("un gestionnaire AMEN gère un rôle AMEN, jamais un rôle TRADING", () => {
    assert.equal(canManageRole({ actorRole: "AGENT", businessUnit: "AMEN", role: amenRole }), true)
    assert.equal(canManageRole({ actorRole: "AGENT", businessUnit: "AMEN", role: tradingRole }), false)
    assert.equal(canManageRole({ actorRole: "ADMIN", businessUnit: "AMEN", role: tradingRole }), false)
  })

  it("seule la Direction touche aux rôles globaux ou système", () => {
    for (const role of [superAdmin, globalCustom, { businessUnit: "AMEN", isSystem: true }]) {
      assert.equal(canManageRole({ actorRole: "AGENT", businessUnit: "AMEN", role }), false)
      assert.equal(canManageRole({ actorRole: "CLIENT", businessUnit: "AMEN", role }), false)
      assert.equal(canManageRole({ actorRole: "ADMIN", businessUnit: "AMEN", role }), true)
    }
  })

  it("un rôle inexistant n'est jamais gérable", () => {
    assert.equal(canManageRole({ actorRole: "ADMIN", businessUnit: "AMEN", role: null }), false)
  })

  it("l'attribution de rôles filtre super_admin, les autres unités et les identifiants inconnus", () => {
    const roles = [
      { id: "amen", ...amenRole },
      { id: "trading", ...tradingRole },
      { id: "super", ...superAdmin },
    ]
    assert.deepEqual(
      assignableRoleIds({ actorRole: "AGENT", businessUnit: "AMEN", requested: ["amen", "trading", "super", "fantome", "amen"], roles }),
      { allowed: ["amen"], refused: ["trading", "super", "fantome"] },
    )
    assert.deepEqual(
      assignableRoleIds({ actorRole: "ADMIN", businessUnit: "AMEN", requested: ["amen", "super", "trading"], roles }),
      { allowed: ["amen", "super"], refused: ["trading"] },
    )
  })

  it("seules les permissions de l'unité peuvent être rattachées à un rôle", () => {
    const permissions = [
      { id: "p-amen", businessUnit: "AMEN" },
      { id: "p-trading", businessUnit: "TRADING" },
    ]
    assert.deepEqual(
      permissionsOfUnit({ businessUnit: "AMEN", requested: ["p-amen", "p-trading", "p-inconnue"], permissions }),
      { allowed: ["p-amen"], refused: ["p-trading", "p-inconnue"] },
    )
  })

  it("un compte Direction n'est créé, modifié ou supprimé que par la Direction", () => {
    const matrix: Array<[string | null, string | null, string | null, boolean]> = [
      ["AGENT", null, "ADMIN", false],
      ["AGENT", "ADMIN", null, false],
      ["CLIENT", "ADMIN", null, false],
      ["AGENT", "AGENT", null, true],
      ["AGENT", "CLIENT", null, true],
      ["AGENT", null, "AGENT", true],
      ["ADMIN", "ADMIN", null, true],
      ["ADMIN", null, "ADMIN", true],
      [null, "ADMIN", null, false],
    ]
    for (const [actorRole, targetRole, requestedRole, ok] of matrix) {
      assert.equal(canManageAccount({ actorRole, targetRole, requestedRole }), ok, `${actorRole} -> ${targetRole}/${requestedRole}`)
    }
  })

  it("création de permission : clé forcée au préfixe unité, cross-unit refusée", () => {
    assert.deepEqual(
      resolvePermissionKey({ businessUnit: "AMEN", module: "ROLES", action: "CREATE" }),
      { ok: true, key: "amen:roles:create" },
    )
    assert.deepEqual(
      resolvePermissionKey({ businessUnit: "AMEN", module: "ROLES", action: "CREATE", key: "amen:roles:custom" }),
      { ok: true, key: "amen:roles:custom" },
    )
    const cross = resolvePermissionKey({
      businessUnit: "AMEN",
      module: "ROLES",
      action: "CREATE",
      key: "trading:roles:create",
    })
    assert.equal(cross.ok, false)
    if (!cross.ok) assert.match(cross.error, /amen:/)

    const invalid = resolvePermissionKey({
      businessUnit: "TRADING",
      module: "USERS",
      action: "READ",
      key: "trading:users create",
    })
    assert.equal(invalid.ok, false)

    assert.equal(isPermissionKeyForUnit("amen:ops:access", "AMEN"), true)
    assert.equal(isPermissionKeyForUnit("trading:ops:access", "AMEN"), false)
    assert.equal(isPermissionKeyForUnit("amen:", "AMEN"), false)
  })
})
