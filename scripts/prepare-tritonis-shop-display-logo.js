/**
 * Détoure le fond noir et recadre le logo COMPLET
 * (emblème 3D + TRITONIS SHOP), bords transparents.
 * Source : tritonis-shop-logo-full.png
 * node scripts/prepare-tritonis-shop-display-logo.js
 */
const path = require("path")
const sharp = require("sharp")

const SRC = path.join(__dirname, "..", "public", "tritonis-shop", "logo", "tritonis-shop-logo-full.png")
const OUT = path.join(__dirname, "..", "public", "tritonis-shop", "logo", "tritonis-shop-logo.png")
const ALPHA_MIN = 16

async function main() {
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height, channels } = info

  const isBlackPlate = (p) => {
    const i = p * channels
    const max = Math.max(data[i], data[i + 1], data[i + 2])
    const min = Math.min(data[i], data[i + 1], data[i + 2])
    return max <= 22 && max - min <= 14
  }

  const seen = new Uint8Array(width * height)
  const stack = []
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return
    const p = y * width + x
    if (seen[p]) return
    const a = data[p * channels + 3]
    if (a < ALPHA_MIN || isBlackPlate(p)) {
      seen[p] = 1
      stack.push(p)
    }
  }
  for (let x = 0; x < width; x += 1) {
    push(x, 0)
    push(x, height - 1)
  }
  for (let y = 0; y < height; y += 1) {
    push(0, y)
    push(width - 1, y)
  }
  while (stack.length) {
    const p = stack.pop()
    data[p * channels + 3] = 0
    const x = p % width
    const y = (p - x) / width
    push(x + 1, y)
    push(x - 1, y)
    push(x, y + 1)
    push(x, y - 1)
  }

  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * channels + 3] > ALPHA_MIN) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) throw new Error("Logo introuvable")

  const pad = 8
  minX = Math.max(0, minX - pad)
  minY = Math.max(0, minY - pad)
  maxX = Math.min(width - 1, maxX + pad)
  maxY = Math.min(height - 1, maxY + pad)
  const w = maxX - minX + 1
  const h = maxY - minY + 1
  const out = Buffer.alloc(w * h * channels)
  for (let y = 0; y < h; y += 1) {
    const from = ((minY + y) * width + minX) * channels
    data.copy(out, y * w * channels, from, from + w * channels)
  }

  await sharp(out, { raw: { width: w, height: h, channels } })
    .png({ compressionLevel: 6 })
    .toFile(OUT)

  const meta = await sharp(OUT).metadata()
  console.log(`logo complet transparent ${meta.width}x${meta.height}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
