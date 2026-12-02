/**
 * Régénère les favicons Amen Cars depuis logo-mark-light.png (fond transparent).
 * node scripts/regenerate-cars-favicons.js
 */
const fs = require("fs")
const path = require("path")
const sharp = require("sharp")

const MARK = path.join(__dirname, "..", "public", "cars", "logo", "logo-mark-light.png")
const ICON_DIR = path.join(__dirname, "..", "public", "cars", "logo", "icons")
const APP_ICON = path.join(__dirname, "..", "app", "cars", "icon.png")

const ICONS = [
  ["icon-512.png", 512],
  ["icon-192.png", 192],
  ["favicon-96x96.png", 96],
  ["favicon-48x48.png", 48],
  ["favicon-32x32.png", 32],
  ["apple-touch-icon.png", 180],
]

async function writeTransparentIcon(markPng, name, size) {
  const inner = Math.round(size * 0.78)
  const scaled = await sharp(markPng)
    .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()

  await sharp({
    create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: scaled, gravity: "center" }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(ICON_DIR, name))

  const meta = await sharp(path.join(ICON_DIR, name)).metadata()
  console.log(`écrit ${name} ${meta.width}x${meta.height}`)
}

async function main() {
  if (!fs.existsSync(MARK)) throw new Error(`Marque introuvable : ${MARK}`)
  fs.mkdirSync(ICON_DIR, { recursive: true })
  const markPng = fs.readFileSync(MARK)

  for (const [name, size] of ICONS) {
    await writeTransparentIcon(markPng, name, size)
  }

  await sharp(path.join(ICON_DIR, "icon-192.png")).toFile(APP_ICON)
  console.log(`copié app/cars/icon.png`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
