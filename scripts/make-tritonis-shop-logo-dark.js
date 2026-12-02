/**
 * Variante sombre : éclaircit navy/ombres, conserve orange et carton.
 * node scripts/make-tritonis-shop-logo-dark.js
 */
const path = require("path")
const sharp = require("sharp")

const SRC = path.join(__dirname, "..", "public", "tritonis-shop", "logo", "tritonis-shop-logo.png")
const DEST = path.join(__dirname, "..", "public", "tritonis-shop", "logo", "tritonis-shop-logo-dark.png")
const ALPHA_MIN = 16

async function main() {
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height, channels } = info
  const out = Buffer.from(data)

  for (let p = 0; p < width * height; p += 1) {
    const i = p * channels
    const a = out[i + 3]
    if (a <= ALPHA_MIN) continue
    const r = out[i]
    const g = out[i + 1]
    const b = out[i + 2]
    const isOrange = r > 140 && g > 30 && g < 185 && b < 120 && r > g + 18 && r > b + 30
    const isBrown = r > 88 && r < 205 && g > 48 && g < 155 && b < 105 && r > g + 8 && g > b - 4
    if (isOrange) continue
    if (isBrown) {
      const lift = 0.22
      out[i] = Math.round(r + (210 - r) * lift)
      out[i + 1] = Math.round(g + (170 - g) * lift)
      out[i + 2] = Math.round(b + (120 - b) * lift)
      continue
    }
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    if (lum >= 198) continue
    const t = Math.min(1, (198 - lum) / 198)
    const strength = lum < 55 ? 1 : lum < 110 ? 0.92 : 0.78
    const k = t * strength
    out[i] = Math.round(r + (244 - r) * k)
    out[i + 1] = Math.round(g + (248 - g) * k)
    out[i + 2] = Math.round(b + (252 - b) * k)
  }

  await sharp(out, { raw: { width, height, channels } })
    .png({ compressionLevel: 6, adaptiveFiltering: true })
    .toFile(DEST)

  const meta = await sharp(DEST).metadata()
  console.log(`écrit ${path.relative(process.cwd(), DEST)} ${meta.width}x${meta.height}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
