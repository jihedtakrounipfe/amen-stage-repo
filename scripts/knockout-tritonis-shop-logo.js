/**
 * Détoure le fond (blanc ou noir) du logo Tritonis Shop vers un PNG transparent.
 * node scripts/knockout-tritonis-shop-logo.js [source]
 */
const path = require("path")
const sharp = require("sharp")

const SRC = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(__dirname, "..", "public", "tritonis-shop", "logo", "tritonis-shop-logo.jpg")
const OUT = path.join(__dirname, "..", "public", "tritonis-shop", "logo", "tritonis-shop-logo.png")
const ALPHA_MIN = 16

function sample(data, channels, width, x, y) {
  const i = (y * width + x) * channels
  return [data[i], data[i + 1], data[i + 2]]
}

async function main() {
  const { data, info } = await sharp(SRC)
    .resize({ width: 2048, kernel: sharp.kernel.lanczos3 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width, height, channels } = info
  const [cr, cg, cb] = sample(data, channels, width, 2, 2)
  const blackBg = Math.max(cr, cg, cb) < 40

  const isBackground = (p) => {
    const i = p * channels
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const min = Math.min(r, g, b)
    const max = Math.max(r, g, b)
    if (blackBg) {
      return max <= 18 && max - min <= 12
    }
    return min >= 226 && max - min <= 22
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

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x
      const i = p * channels
      if (data[i + 3] === 0) continue
      const minC = Math.min(data[i], data[i + 1], data[i + 2])
      const maxC = Math.max(data[i], data[i + 1], data[i + 2])
      const fringe = blackBg ? maxC <= 28 && maxC - minC <= 14 : minC >= 222 && maxC - minC <= 22
      if (!fringe) continue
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
      if (blackBg) {
        data[i + 3] = Math.max(0, Math.round(255 * (maxC / 28)))
      } else {
        const t = (255 - minC) / (255 - 222)
        data[i + 3] = Math.max(0, Math.round(255 * Math.min(1, t)))
      }
    }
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
  if (maxX < 0) throw new Error("Aucune matière détectée")

  const pad = 12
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
    .png({ compressionLevel: 6, adaptiveFiltering: true })
    .toFile(OUT)

  const meta = await sharp(OUT).metadata()
  console.log(`fond ${blackBg ? "noir" : "blanc"} → ${path.relative(process.cwd(), OUT)} ${meta.width}x${meta.height}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
