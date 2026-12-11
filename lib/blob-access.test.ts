import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  PRIVATE_BLOB_UNAVAILABLE_MESSAGE,
  blobAccessForVisibility,
  classifyBlobUrl,
  classifyStoredDocument,
  isPrivateBlobConfigured,
  listPrivateDocsNeedingBlobMigration,
} from "./blob-access"

describe("configuration Blob privé", () => {
  it("détecte un store dédié ou un store principal privé", () => {
    assert.equal(isPrivateBlobConfigured({}), false)
    assert.equal(isPrivateBlobConfigured({ BLOB_STORE_ACCESS: "public" }), false)
    assert.equal(isPrivateBlobConfigured({ BLOB_STORE_ACCESS: "private" }), true)
    assert.equal(isPrivateBlobConfigured({ BLOB_PRIVATE_READ_WRITE_TOKEN: "tok" }), true)
    assert.equal(isPrivateBlobConfigured({ BLOB_PRIVATE_READ_WRITE_TOKEN: "  " }), false)
  })

  it("refuse PRIVATE sans config et n'uploade jamais en public pour masquer le trou", () => {
    assert.throws(
      () => blobAccessForVisibility("PRIVATE", {}),
      (err: Error) => err.message === PRIVATE_BLOB_UNAVAILABLE_MESSAGE,
    )
    assert.equal(blobAccessForVisibility("COMPANY", {}), "public")
    assert.equal(blobAccessForVisibility("PRIVATE", { BLOB_STORE_ACCESS: "private" }), "private")
    assert.equal(blobAccessForVisibility("COMPANY", { BLOB_STORE_ACCESS: "private" }), "private")
    assert.equal(
      blobAccessForVisibility("PRIVATE", { BLOB_PRIVATE_READ_WRITE_TOKEN: "priv" }),
      "private",
    )
  })
})

describe("classification des URL Blob", () => {
  it("distingue store privé, public et inconnu", () => {
    assert.equal(
      classifyBlobUrl("https://abc123.private.blob.vercel-storage.com/TRADING_PRIV/a.pdf"),
      "private-store",
    )
    assert.equal(
      classifyBlobUrl("https://abc123.public.blob.vercel-storage.com/TRADING_PRIV/a.pdf"),
      "public-store",
    )
    assert.equal(
      classifyBlobUrl("https://abc123.blob.vercel-storage.com/TRADING_ENT/a.pdf"),
      "public-store",
    )
    assert.equal(classifyBlobUrl("not-a-url"), "unknown")
  })

  it("marque les PRIVATE encore publics comme candidats à migration sans migrer", () => {
    const legacy = {
      visibility: "PRIVATE" as const,
      url: "https://x.public.blob.vercel-storage.com/AMEN_PRIV/secret.pdf",
    }
    const migrated = {
      visibility: "PRIVATE" as const,
      url: "https://x.private.blob.vercel-storage.com/AMEN_PRIV/secret.pdf",
    }
    const company = {
      visibility: "COMPANY" as const,
      url: "https://x.public.blob.vercel-storage.com/TRADING_ENT/ok.pdf",
    }

    assert.equal(classifyStoredDocument(legacy).status, "public-at-rest")
    assert.equal(classifyStoredDocument(legacy).migration?.reason, "private-visibility-on-public-blob")
    assert.equal(classifyStoredDocument(migrated).status, "private-at-rest")
    assert.equal(classifyStoredDocument(company).migration, undefined)

    const list = listPrivateDocsNeedingBlobMigration([legacy, migrated, company])
    assert.equal(list.length, 1)
    assert.equal(list[0].url, legacy.url)
  })
})
