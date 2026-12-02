/**
 * Prépare les assets logo du portail Tritonis depuis le JPEG source.
 * - détourage du fond blanc (flood fill depuis les bords)
 * - recadrage, séparation emblème / lockup complet
 * - favicons et icon App Router
 *
 * Lancer : node scripts/build-group-logo.js
 */
const fs = require("fs")
const path = require("path")
const sharp = require("sharp")

const SOURCE =
  process.argv[2] ||
  path.join(
    __dirname,
    "..",
    "public",
    "tritonis",
    "logo",
    "source.jpg",
  )

const OUT_DIR = path.join(__dirname, "..", "public", "tritonis", "logo")
const ICON_DIR = path.join(OUT_DIR, "icons")
const ALPHA_MIN = 16
const BG_MIN = 246

async function raw(buffer) {
  const { data, info } = await sharp(buffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height, channels: info.channels }
}

function toPng({ data, width, height, channels }) {
  return sharp(Buffer.from(data), { raw: { width, height, channels } }).png({
    compressionLevel: 9,
  })
}

function isBackgroundPixel(data, p, channels) {
  const i = p * channels
  const r = data[i]
  const g = data[i + 1]
  const b = data[i + 2]
  const span = Math.max(r, g, b) - Math.min(r, g, b)
  return r >= BG_MIN && g >= BG_MIN && b >= BG_MIN && span <= 14
}

async function removeOuterBackground(buffer) {
  const img = await raw(buffer)
  const { data, width, height, channels } = img
  const seen = new Uint8Array(width * height)
  const stack = []
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return
    const p = y * width + x
    if (seen[p] || !isBackgroundPixel(data, p, channels)) return
    seen[p] = 1
    stack.push(p)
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

  // Anti-alias : pixels presque blancs collés au fond deviennent translucides.
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x
      const i = p * channels
      if (data[i + 3] === 0) continue
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      const minC = Math.min(r, g, b)
      if (minC < 232) continue
      let nextToClear = false
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
        if (data[(ny * width + nx) * channels + 3] === 0) {
          nextToClear = true
          break
        }
      }
      if (!nextToClear) continue
      const t = (255 - minC) / (255 - 232)
      data[i + 3] = Math.max(0, Math.round(255 * Math.min(1, t * 1.4)))
    }
  }

  return img
}

function cropToContent(img, bounds) {
  const { data, width, height, channels } = img
  const top = bounds?.top ?? 0
  const bottom = bounds?.bottom ?? height
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1

  for (let y = top; y < bottom; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * channels + 3] > ALPHA_MIN) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) throw new Error("Aucune matière détectée")

  const pad = 4
  minX = Math.max(0, minX - pad)
  minY = Math.max(top, minY - pad)
  maxX = Math.min(width - 1, maxX + pad)
  maxY = Math.min(bottom - 1, maxY + pad)

  const w = maxX - minX + 1
  const h = maxY - minY + 1
  const out = Buffer.alloc(w * h * channels)
  for (let y = 0; y < h; y += 1) {
    const from = ((minY + y) * width + minX) * channels
    data.copy(out, y * w * channels, from, from + w * channels)
  }
  return { data: out, width: w, height: h, channels }
}

/** Première bande vide sous l'emblème (globe + trident), pas les interlignes du texte. */
function findEmblemSplit(img) {
  const { data, width, height, channels } = img
  const start = Math.floor(height * 0.45)
  const end = Math.floor(height * 0.78)
  let runStart = -1

  for (let y = start; y <= end; y += 1) {
    let count = 0
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * channels + 3] > ALPHA_MIN) count += 1
    }
    const empty = count <= 8
    if (empty && runStart === -1) runStart = y
    if ((!empty || y === end) && runStart !== -1) {
      const length = y - runStart
      if (length >= 2) {
        return { length, middle: Math.floor(runStart + length / 2) }
      }
      runStart = -1
    }
  }
  return { length: 0, middle: -1 }
}

async function writeResized(filePath, img, resize) {
  const buffer = await sharp(await toPng(img).toBuffer())
    .resize({ ...resize, fit: "inside", withoutEnlargement: true })
    .png({ compressionLevel: 9 })
    .toBuffer()
  fs.writeFileSync(filePath, buffer)
  const meta = await sharp(buffer).metadata()
  console.log(
    `écrit ${path.basename(filePath)} ${meta.width}x${meta.height} · ${Math.round(buffer.length / 1024)} Ko`,
  )
  return meta
}

async function writeTransparentIcon(markPng, name, size) {
  const inner = Math.round(size * 0.86)
  const scaled = await sharp(markPng)
    .resize(inner, inner, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer()

  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: scaled, gravity: "center" }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(ICON_DIR, name))

  const meta = await sharp(path.join(ICON_DIR, name)).metadata()
  console.log(`écrit ${name} ${meta.width}x${meta.height}`)
}

async function main() {
  if (!fs.existsSync(SOURCE)) throw new Error(`Source introuvable : ${SOURCE}`)
  fs.mkdirSync(ICON_DIR, { recursive: true })

  const source = fs.readFileSync(SOURCE)
  const srcMeta = await sharp(source).metadata()
  console.log(`source ${srcMeta.width}x${srcMeta.height}`)

  const cleaned = await removeOuterBackground(source)
  const full = cropToContent(cleaned)
  console.log(`logo complet ${full.width}x${full.height}`)

  const split = findEmblemSplit(full)
  if (split.middle < 0) throw new Error("Séparation emblème / texte introuvable")
  const mark = cropToContent(full, { top: 0, bottom: split.middle })
  console.log(`emblème ${mark.width}x${mark.height} · split y=${split.middle}`)

  const fullMeta = await writeResized(path.join(OUT_DIR, "logo-full.png"), full, {
    width: 1000,
  })
  const markMeta = await writeResized(path.join(OUT_DIR, "logo-mark.png"), mark, {
    height: 640,
  })

  const markPng = await toPng(mark).toBuffer()

  const icons = [
    ["icon-512.png", 512],
    ["icon-192.png", 192],
    ["favicon-96x96.png", 96],
    ["favicon-48x48.png", 48],
    ["favicon-32x32.png", 32],
    ["apple-touch-icon.png", 180],
  ]
  for (const [name, size] of icons) {
    await writeTransparentIcon(markPng, name, size)
  }

  fs.writeFileSync(
    path.join(OUT_DIR, "dimensions.json"),
    `${JSON.stringify(
      {
        full: { width: fullMeta.width, height: fullMeta.height },
        mark: { width: markMeta.width, height: markMeta.height },
      },
      null,
      2,
    )}\n`,
  )
}

main().catch((error) => {
  console.error("ERREUR", error)
  process.exitCode = 1
})
