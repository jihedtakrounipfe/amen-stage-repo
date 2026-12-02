/**
 * Favicons Tritonis Shop : logo COMPLET (emblème 3D + TRITONIS SHOP).
 * node scripts/regenerate-tritonis-shop-favicons.js
 */
const fs = require("fs")
const path = require("path")
const sharp = require("sharp")

const SRC = path.join(__dirname, "..", "public", "tritonis-shop", "logo", "tritonis-shop-logo.png")
const ICON_DIR = path.join(__dirname, "..", "public", "tritonis-shop", "logo", "icons")
const APP_ICON = path.join(__dirname, "..", "app", "tritonis-shop", "icon.png")
const OG = path.join(__dirname, "..", "public", "tritonis-shop", "logo", "og.png")
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 }

const ICONS = [
  ["icon-512.png", 512],
  ["icon-192.png", 192],
  ["favicon-96x96.png", 96],
  ["favicon-48x48.png", 48],
  ["favicon-32x32.png", 32],
  ["apple-touch-icon.png", 180],
]

async function fullLogoBuffer() {
  const { data, info } = await sharp(SRC)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width, height, channels } = info
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * channels + 3] > 24) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  return sharp(SRC)
    .extract({
      left: minX,
      top: minY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
    })
    .png()
    .toBuffer()
}

function roundedRectSvg(size, radius) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">` +
      `<rect width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="#fff"/>` +
      `</svg>`,
  )
}

async function writeIcon(markPng, name, size) {
  const radius = Math.max(5, Math.round(size * 0.16))
  const scaled = await sharp(markPng)
    .resize(size, size, {
      fit: "cover",
      position: "centre",
      background: CLEAR,
    })
    .png()
    .toBuffer()
  const mask = await sharp(roundedRectSvg(size, radius)).png().toBuffer()
  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: CLEAR,
    },
  })
    .composite([
      { input: scaled, gravity: "center" },
      { input: mask, blend: "dest-in" },
    ])
    .png({ compressionLevel: 9 })
    .toFile(path.join(ICON_DIR, name))
  console.log(`écrit ${name} ${size}x${size} rx=${radius}`)
}

async function main() {
  if (!fs.existsSync(SRC)) throw new Error(`Logo introuvable : ${SRC}`)
  fs.mkdirSync(ICON_DIR, { recursive: true })
  const fullLogo = await fullLogoBuffer()

  for (const [name, size] of ICONS) {
    await writeIcon(fullLogo, name, size)
  }

  fs.mkdirSync(path.dirname(APP_ICON), { recursive: true })
  await sharp(path.join(ICON_DIR, "icon-192.png")).toFile(APP_ICON)
  console.log("copié app/tritonis-shop/icon.png")
  await sharp(path.join(ICON_DIR, "favicon-32x32.png")).toFile(path.join(ICON_DIR, "favicon.ico"))
  console.log("écrit favicon.ico")

  const ogLogo = await sharp(fullLogo)
    .resize(720, 420, { fit: "inside", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()
  await sharp({
    create: { width: 1200, height: 630, channels: 4, background: { r: 7, g: 11, b: 16, alpha: 1 } },
  })
    .composite([{ input: ogLogo, gravity: "center" }])
    .png({ compressionLevel: 8 })
    .toFile(OG)
  console.log("écrit og.png 1200x630")
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
