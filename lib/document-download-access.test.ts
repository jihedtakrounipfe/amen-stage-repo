import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { decideDocumentDownload } from "./document-download-access"

const owner = { id: "owner", role: "CLIENT" }
const client = { id: "client", role: "CLIENT" }
const admin = { id: "admin", role: "ADMIN" }

describe("téléchargement d'un document", () => {
  it("refuse un visiteur anonyme", () => {
    assert.equal(decideDocumentDownload({
      user: null,
      document: { userId: "owner", visibility: "PRIVATE", folderId: null },
      folderReadable: true,
    }), "unauthenticated")
  })

  it("ne laisse pas un CLIENT télécharger le document privé d'un autre", () => {
    assert.equal(decideDocumentDownload({
      user: client,
      document: { userId: "owner", visibility: "PRIVATE", folderId: null },
      folderReadable: true,
    }), "not-found")
  })

  it("ne révèle pas un document quand l'identifiant change", () => {
    assert.equal(decideDocumentDownload({
      user: client,
      document: null,
      folderReadable: false,
    }), "not-found")
  })

  it("laisse le propriétaire CLIENT lire son document privé", () => {
    assert.equal(decideDocumentDownload({
      user: owner,
      document: { userId: "owner", visibility: "PRIVATE", folderId: null },
      folderReadable: true,
    }), "allow")
  })

  it("laisse un ADMIN lire un document d'entreprise et un dossier autorisé", () => {
    assert.equal(decideDocumentDownload({
      user: admin,
      document: { userId: "owner", visibility: "COMPANY", folderId: null },
      folderReadable: false,
    }), "allow")
    assert.equal(decideDocumentDownload({
      user: admin,
      document: { userId: "owner", visibility: "COMPANY", folderId: "folder-1" },
      folderReadable: true,
    }), "allow")
  })

  it("ne donne pas à un ADMIN le document privé d'un autre", () => {
    assert.equal(decideDocumentDownload({
      user: admin,
      document: { userId: "owner", visibility: "PRIVATE", folderId: null },
      folderReadable: true,
    }), "not-found")
  })

  it("laisse un CLIENT lire un COMPANY sans dossier (session requise)", () => {
    assert.equal(decideDocumentDownload({
      user: client,
      document: { userId: "owner", visibility: "COMPANY", folderId: null },
      folderReadable: false,
    }), "allow")
  })

  it("refuse un COMPANY dans un dossier non lisible", () => {
    assert.equal(decideDocumentDownload({
      user: client,
      document: { userId: "owner", visibility: "COMPANY", folderId: "folder-1" },
      folderReadable: false,
    }), "not-found")
  })
})
