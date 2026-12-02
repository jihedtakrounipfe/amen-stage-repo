/**
 * Prépare les assets logo Amen Shop depuis le PNG source.
 * - détourage du fond blanc (flood fill depuis les bords, préserve les blancs internes)
 * - recadrage exact sur la matière, découpe monogramme / signature
 * - variantes pour fonds sombres (navy → blanc, violet éclairci)
 * - favicons, icônes et image Open Graph
 * - relevé des couleurs de marque
 *
 * Lancer : node scripts/build-shop-logo.js "<chemin du png source>"
 */
const fs = require("fs")
const path = require("path")
const sharp = require("sharp")

const SOURCE =
  process.argv[2] ||
  [
    path.join(process.env.USERPROFILE || process.env.HOME || "", "Desktop", "lgl.png"),
    path.join(process.env.USERPROFILE || process.env.HOME || "", "Bureau", "lgl.png"),
    path.join(process.env.USERPROFILE || process.env.HOME || "", "Downloads", "Logo AMEN, mouvement et commerce.png"),
  ].find((candidate) => fs.existsSync(candidate))

const OUT_DIR = path.join(__dirname, "..", "public", "shop", "logo")
const ICON_DIR = path.join(OUT_DIR, "icons")

const ALPHA_MIN = 16

async function raw(buffer) {
  const { data, info } = await sharp(buffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height, channels: info.channels }
}

function toPng({ data, width, height, channels }) {
  return sharp(Buffer.from(data), { raw: { width, height, channels } }).png({ compressionLevel: 9 })
}

/** Rend transparent le fond clair extérieur, sans toucher aux zones claires internes. */
async function removeOuterBackground(buffer) {
  const img = await raw(buffer)
  const { data, width, height, channels } = img
  const isBackground = (p) => {
    const i = p * channels
    return data[i] >= 236 && data[i + 1] >= 236 && data[i + 2] >= 236
  }

  const seen = new Uint8Array(width * height)
  const stack = []
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return
    const p = y * width + x
    if (seen[p] || !isBackground(p)) return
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

  const w = maxX - minX + 1
  const h = maxY - minY + 1
  const out = Buffer.alloc(w * h * channels)
  for (let y = 0; y < h; y += 1) {
    const from = ((minY + y) * width + minX) * channels
    data.copy(out, y * w * channels, from, from + w * channels)
  }
  return { data: out, width: w, height: h, channels }
}

async function stackPng(topImg, bottomImg, gap = 10) {
  const topBuf = await toPng(topImg).toBuffer()
  const bottomBuf = await toPng(bottomImg).toBuffer()
  const topMeta = await sharp(topBuf).metadata()
  const bottomMeta = await sharp(bottomBuf).metadata()
  const width = Math.max(topMeta.width, bottomMeta.width)
  const height = topMeta.height + gap + bottomMeta.height
  const topLeft = Math.floor((width - topMeta.width) / 2)
  const bottomLeft = Math.floor((width - bottomMeta.width) / 2)

  return sharp({
    create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([
      { input: topBuf, left: topLeft, top: 0 },
      { input: bottomBuf, left: bottomLeft, top: topMeta.height + gap },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer()
}

/** Lignes vides → séparation monogramme / signature texte. */
function findSplit(img) {
  const { data, width, height, channels } = img
  const rows = []
  for (let y = 0; y < height; y += 1) {
    let count = 0
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * channels + 3] > ALPHA_MIN) count += 1
    }
    rows.push(count)
  }

  const start = Math.floor(height * 0.3)
  const end = Math.floor(height * 0.85)
  let best = { length: 0, middle: -1 }
  let runStart = -1
  for (let y = start; y <= end; y += 1) {
    const empty = rows[y] <= 2
    if (empty && runStart === -1) runStart = y
    if ((!empty || y === end) && runStart !== -1) {
      const length = y - runStart
      if (length > best.length) best = { length, middle: Math.floor(runStart + length / 2) }
      runStart = -1
    }
  }
  return best
}

/**
 * Variante fonds sombres :
 * - orange #FD5300 conservé
 * - navy / texte sombre → blanc
 */
function toDarkVariant(img) {
  const { data, width, height, channels } = img
  const out = Buffer.from(data)
  for (let p = 0; p < width * height; p += 1) {
    const i = p * channels
    if (out[i + 3] <= ALPHA_MIN) continue
    const r = out[i]
    const g = out[i + 1]
    const b = out[i + 2]
    const isOrange = r > 160 && g > 25 && g < 150 && b < 80
    if (isOrange) {
      out[i] = 253
      out[i + 1] = 83
      out[i + 2] = 0
    } else {
      out[i] = 255
      out[i + 1] = 255
      out[i + 2] = 255
    }
  }
  return { data: out, width, height, channels }
}

async function dominantColors(img, max = 6) {
  const { data, width, height, channels } = img
  const buckets = new Map()
  for (let p = 0; p < width * height; p += 1) {
    const i = p * channels
    if (data[i + 3] < 200) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    if (r > 236 && g > 236 && b > 236) continue
    const key = `${r >> 4}-${g >> 4}-${b >> 4}`
    const e = buckets.get(key) || { count: 0, r: 0, g: 0, b: 0 }
    e.count += 1
    e.r += r
    e.g += g
    e.b += b
    buckets.set(key, e)
  }
  return [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, max)
    .map((e) => ({
      hex: `#${[e.r, e.g, e.b]
        .map((s) => Math.round(s / e.count).toString(16).padStart(2, "0"))
        .join("")}`,
      pixels: e.count,
    }))
}

async function main() {
  if (!fs.existsSync(SOURCE)) throw new Error(`Source introuvable : ${SOURCE}`)
  fs.mkdirSync(ICON_DIR, { recursive: true })

  const source = fs.readFileSync(SOURCE)
  console.log(`source ${(await sharp(source).metadata()).width}x${(await sharp(source).metadata()).height}`)

  const cleaned = await removeOuterBackground(source)
  const full = cropToContent(cleaned)
  console.log(`logo complet ${full.width}x${full.height}`)
  console.log("couleurs de marque :", await dominantColors(full))

  const split = findSplit(full)
  if (split.middle < 0) throw new Error("Séparation monogramme / texte introuvable")
  const mark = cropToContent(full, { top: 0, bottom: split.middle })
  const wordmark = cropToContent(full, { top: split.middle, bottom: full.height })
  console.log(`monogramme ${mark.width}x${mark.height} · signature ${wordmark.width}x${wordmark.height}`)

  // « AMEN » et le sous-titre séparément : le sous-titre est illisible sous ~28 px.
  const wordSplit = findSplit(wordmark)
  const name =
    wordSplit.middle > 0 ? cropToContent(wordmark, { top: 0, bottom: wordSplit.middle }) : wordmark
  const tagline =
    wordSplit.middle > 0
      ? cropToContent(wordmark, { top: wordSplit.middle, bottom: wordmark.height })
      : null
  console.log(
    `nom ${name.width}x${name.height}` +
      (tagline ? ` · sous-titre ${tagline.width}x${tagline.height}` : " · sous-titre non détecté"),
  )

  /**
   * Le logo s'affiche entre 16 et 56 px de haut : on exporte en taille utile
   * (marge x3 pour les écrans retina) et en PNG indexé, l'aplat s'y prête.
   */
  const assets = [
    ["logo-full.png", full, { width: 900 }],
    ["logo-full-dark.png", toDarkVariant(full), { width: 900 }],
    ["logo-mark.png", mark, { height: 240 }],
    ["logo-mark-dark.png", toDarkVariant(mark), { height: 240 }],
    ["logo-wordmark.png", wordmark, { width: 760 }],
    ["logo-wordmark-dark.png", toDarkVariant(wordmark), { width: 760 }],
    ["logo-name.png", name, { width: 640 }],
    ["logo-name-dark.png", toDarkVariant(name), { width: 640 }],
    ...(tagline
      ? [
          ["logo-tagline.png", tagline, { width: 640 }],
          ["logo-tagline-dark.png", toDarkVariant(tagline), { width: 640 }],
        ]
      : []),
  ]
  for (const [name, img, resize] of assets) {
    const buffer = await sharp(await toPng(img).toBuffer())
      .resize({ ...resize, fit: "inside", withoutEnlargement: true })
      .png({ palette: true, quality: 92, compressionLevel: 9 })
      .toBuffer()
    fs.writeFileSync(path.join(OUT_DIR, name), buffer)
    const m = await sharp(buffer).metadata()
    console.log(`écrit ${name} ${m.width}x${m.height} · ${Math.round(buffer.length / 1024)} Ko`)
  }

  const amenPair = [
    ["logo-amen.png", await stackPng(mark, name)],
    ["logo-amen-dark.png", await stackPng(toDarkVariant(mark), toDarkVariant(name))],
  ]
  for (const [fileName, buffer] of amenPair) {
    const out = await sharp(buffer)
      .resize({ width: 900, fit: "inside", withoutEnlargement: true })
      .png({ palette: true, quality: 92, compressionLevel: 9 })
      .toBuffer()
    fs.writeFileSync(path.join(OUT_DIR, fileName), out)
    const m = await sharp(out).metadata()
    console.log(`écrit ${fileName} ${m.width}x${m.height} · ${Math.round(out.length / 1024)} Ko`)
  }

  // Icônes : monogramme centré, fond transparent (onglet navigateur + SEO)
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
    const inner = Math.round(size * 0.78)
    const scaled = await sharp(markPng)
      .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .toBuffer()
    await sharp({
      create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: scaled, gravity: "center" }])
      .png({ compressionLevel: 9 })
      .toFile(path.join(ICON_DIR, name))
  }
  console.log(`icônes : ${icons.length}`)

  // Open Graph : logo clair sur fond violet profond
  const ogLogo = await sharp(await toPng(toDarkVariant(full)).toBuffer())
    .resize(760, null, { fit: "inside" })
    .toBuffer()
  await sharp({
    create: { width: 1200, height: 630, channels: 4, background: { r: 2, g: 13, b: 30, alpha: 1 } },
  })
    .composite([{ input: ogLogo, gravity: "center" }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT_DIR, "og.png"))
  console.log("écrit og.png")
}

main().catch((error) => {
  console.error("ERREUR", error.message)
  process.exitCode = 1
})
