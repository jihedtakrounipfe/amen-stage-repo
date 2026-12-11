import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { resolveBlobReadWriteToken, resolveUploadToken } from "./private-blob"

describe("tokens Blob lecture / upload", () => {
  it("préfère le token privé dédié pour access private", () => {
    const env = {
      BLOB_PRIVATE_READ_WRITE_TOKEN: "private-tok",
      BLOB_TRADING_READ_WRITE_TOKEN: "trading-tok",
    }
    assert.equal(resolveBlobReadWriteToken("private", env), "private-tok")
    assert.equal(resolveUploadToken("private", env), "private-tok")
    assert.equal(resolveUploadToken("public", env), "trading-tok")
  })

  it("retombe sur le token trading si le store principal est le store privé", () => {
    const env = { BLOB_TRADING_READ_WRITE_TOKEN: "trading-tok" }
    assert.equal(resolveBlobReadWriteToken("private", env), "trading-tok")
    assert.equal(resolveUploadToken("public", env), "trading-tok")
  })
})
