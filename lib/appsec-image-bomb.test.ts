import assert from "node:assert/strict"
import { deflateSync } from "node:zlib"
import { describe, it } from "node:test"
import { MAX_INPUT_PIXELS, optimizeShopGalleryVariants, optimizeVehicleImage } from "./optimize-image"

function crc32(bytes: Buffer): number {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, "ascii"), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

/** PNG de quelques centaines d'octets dont l'en-tête annonce une image géante (bombe de décompression). */
function pngHeader(width: number, height: number): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 0
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(Buffer.alloc(64))),
    chunk("IEND", Buffer.alloc(0)),
  ])
}

describe("AppSec — bombes de décompression d'images (sharp)", () => {
  it("la limite de pixels reste raisonnable (≤ 60 Mpx)", () => {
    assert.ok(MAX_INPUT_PIXELS <= 60_000_000)
  })

  it("refuse une image dont l'en-tête dépasse la limite, avant décodage", async () => {
    // 100 Mpx : sous le défaut de sharp (~268 Mpx), donc seul le réglage explicite la bloque.
    const bomb = pngHeader(10_000, 10_000)
    assert.ok(bomb.length < 1024)
    await assert.rejects(() => optimizeVehicleImage(bomb), /pixel limit|trop grande/i)
    await assert.rejects(() => optimizeShopGalleryVariants(bomb), /pixel limit|trop grande/i)
  })
})
