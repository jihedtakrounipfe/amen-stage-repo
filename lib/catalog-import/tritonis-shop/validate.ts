export type Issue = { path: string; code: string; message: string }

export type ShopCategory = {
  id: string
  slug: string
  name: Record<string, unknown>
  description: Record<string, unknown> | null
  sortOrder: number
  isActive: boolean
  parentSlug: string | null
}

export type ShopProduct = {
  id: string
  categorySlug: string
  name: Record<string, unknown>
  description: Record<string, unknown> | null
  price: number
  currency: string
  imageUrl: string | null
  origin: string | null
  specs: unknown
  stockQty: number
  isActive: boolean
  sortOrder: number
}

export type ShopImage = {
  id: string
  productId: string
  url: string
  alt: string | null
  sortOrder: number
}

export type ShopAnnouncement = {
  id: string
  slot: string
  tone: string
  href: string
  productId: string | null
  imageUrl: string | null
  kicker: Record<string, unknown>
  title: Record<string, unknown>
  line: Record<string, unknown>
  cta: Record<string, unknown>
  sortOrder: number
  isActive: boolean
}

export type ShopValidation = {
  ok: boolean
  errors: Issue[]
  counts: { categories: number; products: number; productImages: number; announcements: number }
  order: string[]
  categories: ShopCategory[]
  products: ShopProduct[]
  productImages: ShopImage[]
  announcements: ShopAnnouncement[]
}

const CATEGORY_FIELDS = ["id", "slug", "name", "description", "sortOrder", "isActive", "parentSlug"]
const PRODUCT_FIELDS = ["id", "categorySlug", "name", "description", "price", "currency", "imageUrl", "origin", "specs", "stockQty", "isActive", "sortOrder"]
const IMAGE_FIELDS = ["id", "productId", "url", "alt", "sortOrder"]
const ANNOUNCEMENT_FIELDS = ["id", "slot", "tone", "href", "productId", "imageUrl", "kicker", "title", "line", "cta", "sortOrder", "isActive"]
const TOP_FIELDS = ["categories", "products", "productImages", "announcements"]
const SENSITIVE = /^(vin|chassisnumber|registrationnumber|pricinginfo|password|passwordhash|token|accesstoken|refreshtoken|customerid|sessiontoken|secret|apikey|userid|email|phone)$/i

const ORDER = [
  "1. Catégories, parents puis enfants",
  "2. Produits",
  "3. Images produit",
  "4. Annonces",
]

function issue(path: string, code: string, message: string): Issue {
  return { path, code, message }
}

export function isAllowedImageUrl(url: string) {
  if (typeof url !== "string" || url.length === 0 || url.length > 2000) return false
  if (url.startsWith("/")) return !url.startsWith("//") && !url.includes("..") && !url.includes("\\")
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== "https:") return false
    if (parsed.search) return false
    const host = parsed.hostname.toLowerCase()
    return host === "blob.vercel-storage.com" || host.endsWith(".blob.vercel-storage.com") || host === "images.unsplash.com"
  } catch {
    return false
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value)
}

function walkSensitive(value: unknown, path: string, errors: Issue[]) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkSensitive(item, `${path}[${index}]`, errors))
    return
  }
  if (!isObject(value)) return
  for (const key of Object.keys(value)) {
    if (SENSITIVE.test(key)) errors.push(issue(`${path}.${key}`, "sensitive", "Champ privé refusé."))
    walkSensitive(value[key], `${path}.${key}`, errors)
  }
}

function unknownFields(row: Record<string, unknown>, allowed: string[], path: string, errors: Issue[]) {
  for (const key of Object.keys(row)) {
    if (!allowed.includes(key)) errors.push(issue(`${path}.${key}`, "unknown", "Champ inattendu."))
  }
}

function requireId(row: Record<string, unknown>, path: string, errors: Issue[]) {
  if (typeof row.id !== "string" || row.id.length === 0 || row.id.length > 191) {
    errors.push(issue(`${path}.id`, "id", "Identifiant invalide."))
    return ""
  }
  return row.id
}

function requireLocalized(row: Record<string, unknown>, key: string, path: string, errors: Issue[], required: boolean) {
  const value = row[key]
  if (value == null) {
    if (required) errors.push(issue(`${path}.${key}`, "required", "Texte localisé manquant."))
    return
  }
  if (!isObject(value)) errors.push(issue(`${path}.${key}`, "type", "Le texte localisé doit être un objet."))
}

function requireInt(row: Record<string, unknown>, key: string, path: string, errors: Issue[], min = 0) {
  const value = row[key]
  if (typeof value !== "number" || !Number.isInteger(value) || value < min) {
    errors.push(issue(`${path}.${key}`, "type", "Nombre entier invalide."))
  }
}

function requireBool(row: Record<string, unknown>, key: string, path: string, errors: Issue[]) {
  if (typeof row[key] !== "boolean") errors.push(issue(`${path}.${key}`, "type", "Booléen invalide."))
}

function optionalString(row: Record<string, unknown>, key: string, path: string, errors: Issue[], max = 500) {
  const value = row[key]
  if (value == null) return
  if (typeof value !== "string" || value.length > max) errors.push(issue(`${path}.${key}`, "type", "Texte invalide."))
}

function orderCategories(rows: ShopCategory[], errors: Issue[]) {
  const bySlug = new Map(rows.map((row) => [row.slug, row]))
  const ordered: ShopCategory[] = []
  const seen = new Set<string>()
  const visit = (row: ShopCategory, stack: string[]) => {
    if (seen.has(row.slug)) return
    if (stack.includes(row.slug)) {
      errors.push(issue(`categories.${row.slug}`, "cycle", "Cycle de catégories."))
      return
    }
    if (row.parentSlug) {
      const parent = bySlug.get(row.parentSlug)
      if (!parent) errors.push(issue(`categories.${row.slug}.parentSlug`, "relation", "Catégorie parente absente."))
      else visit(parent, [...stack, row.slug])
    }
    seen.add(row.slug)
    ordered.push(row)
  }
  for (const row of rows) visit(row, [])
  return ordered
}

export function validateTritonisShopExport(input: unknown): ShopValidation {
  const errors: Issue[] = []
  const empty: ShopValidation = {
    ok: false,
    errors,
    counts: { categories: 0, products: 0, productImages: 0, announcements: 0 },
    order: ORDER,
    categories: [],
    products: [],
    productImages: [],
    announcements: [],
  }
  if (!isObject(input)) {
    errors.push(issue("$", "type", "L'export doit être un objet."))
    return empty
  }
  walkSensitive(input, "$", errors)
  unknownFields(input, TOP_FIELDS, "$", errors)
  const categories = Array.isArray(input.categories) ? input.categories : null
  const products = Array.isArray(input.products) ? input.products : null
  const productImages = Array.isArray(input.productImages) ? input.productImages : null
  const announcements = Array.isArray(input.announcements) ? input.announcements : null
  if (!categories || !products || !productImages || !announcements) {
    errors.push(issue("$", "collections", "Les quatre collections sont obligatoires."))
    return empty
  }

  const slugs = new Set<string>()
  const categoryIds = new Set<string>()
  const parsedCategories: ShopCategory[] = []
  categories.forEach((row, index) => {
    const path = `categories[${index}]`
    if (!isObject(row)) {
      errors.push(issue(path, "type", "Catégorie invalide."))
      return
    }
    unknownFields(row, CATEGORY_FIELDS, path, errors)
    const id = requireId(row, path, errors)
    if (typeof row.slug !== "string" || !/^[A-Za-z0-9_-]{1,120}$/.test(row.slug)) {
      errors.push(issue(`${path}.slug`, "slug", "Slug de catégorie invalide."))
    } else if (slugs.has(row.slug)) errors.push(issue(`${path}.slug`, "duplicate", "Slug déjà utilisé."))
    else slugs.add(row.slug)
    if (id && categoryIds.has(id)) errors.push(issue(`${path}.id`, "duplicate", "Identifiant déjà utilisé."))
    if (id) categoryIds.add(id)
    requireLocalized(row, "name", path, errors, true)
    requireLocalized(row, "description", path, errors, false)
    requireInt(row, "sortOrder", path, errors)
    requireBool(row, "isActive", path, errors)
    optionalString(row, "parentSlug", path, errors, 80)
    if (row.parentSlug != null && row.parentSlug === row.slug) {
      errors.push(issue(`${path}.parentSlug`, "cycle", "Une catégorie ne peut pas être son propre parent."))
    }
    if (typeof row.slug === "string" && typeof row.id === "string" && isObject(row.name)) {
      parsedCategories.push({
        id: row.id,
        slug: row.slug,
        name: row.name,
        description: isObject(row.description) ? row.description : null,
        sortOrder: typeof row.sortOrder === "number" ? row.sortOrder : 0,
        isActive: row.isActive === true,
        parentSlug: typeof row.parentSlug === "string" ? row.parentSlug : null,
      })
    }
  })
  const ordered = orderCategories(parsedCategories, errors)

  const productIds = new Set<string>()
  const parsedProducts: ShopProduct[] = []
  products.forEach((row, index) => {
    const path = `products[${index}]`
    if (!isObject(row)) {
      errors.push(issue(path, "type", "Produit invalide."))
      return
    }
    unknownFields(row, PRODUCT_FIELDS, path, errors)
    const id = requireId(row, path, errors)
    if (id && productIds.has(id)) errors.push(issue(`${path}.id`, "duplicate", "Identifiant déjà utilisé."))
    if (id) productIds.add(id)
    if (typeof row.categorySlug !== "string" || !slugs.has(row.categorySlug)) {
      errors.push(issue(`${path}.categorySlug`, "relation", "Catégorie du produit absente."))
    }
    requireLocalized(row, "name", path, errors, true)
    requireLocalized(row, "description", path, errors, false)
    if (typeof row.price !== "number" || !Number.isFinite(row.price) || row.price < 0) {
      errors.push(issue(`${path}.price`, "type", "Prix invalide."))
    }
    if (typeof row.currency !== "string" || !/^[A-Z]{3}$/.test(row.currency)) {
      errors.push(issue(`${path}.currency`, "type", "Devise invalide."))
    }
    if (row.imageUrl != null && (typeof row.imageUrl !== "string" || !isAllowedImageUrl(row.imageUrl))) {
      errors.push(issue(`${path}.imageUrl`, "url", "URL d'image non autorisée."))
    }
    optionalString(row, "origin", path, errors, 120)
    if (row.specs != null && typeof row.specs !== "object") errors.push(issue(`${path}.specs`, "type", "Spécifications invalides."))
    requireInt(row, "stockQty", path, errors)
    requireBool(row, "isActive", path, errors)
    requireInt(row, "sortOrder", path, errors)
    if (id && typeof row.categorySlug === "string" && isObject(row.name)) {
      parsedProducts.push({
        id,
        categorySlug: row.categorySlug,
        name: row.name,
        description: isObject(row.description) ? row.description : null,
        price: typeof row.price === "number" ? row.price : 0,
        currency: typeof row.currency === "string" ? row.currency : "CAD",
        imageUrl: typeof row.imageUrl === "string" ? row.imageUrl : null,
        origin: typeof row.origin === "string" ? row.origin : null,
        specs: row.specs ?? null,
        stockQty: typeof row.stockQty === "number" ? row.stockQty : 0,
        isActive: row.isActive === true,
        sortOrder: typeof row.sortOrder === "number" ? row.sortOrder : 0,
      })
    }
  })

  const imageIds = new Set<string>()
  const parsedImages: ShopImage[] = []
  productImages.forEach((row, index) => {
    const path = `productImages[${index}]`
    if (!isObject(row)) {
      errors.push(issue(path, "type", "Image invalide."))
      return
    }
    unknownFields(row, IMAGE_FIELDS, path, errors)
    const id = requireId(row, path, errors)
    if (id && imageIds.has(id)) errors.push(issue(`${path}.id`, "duplicate", "Identifiant déjà utilisé."))
    if (id) imageIds.add(id)
    if (typeof row.productId !== "string" || !productIds.has(row.productId)) {
      errors.push(issue(`${path}.productId`, "relation", "Produit de l'image absent."))
    }
    if (typeof row.url !== "string" || !isAllowedImageUrl(row.url)) {
      errors.push(issue(`${path}.url`, "url", "URL d'image non autorisée."))
    }
    optionalString(row, "alt", path, errors, 300)
    requireInt(row, "sortOrder", path, errors)
    if (id && typeof row.productId === "string" && typeof row.url === "string") {
      parsedImages.push({
        id,
        productId: row.productId,
        url: row.url,
        alt: typeof row.alt === "string" ? row.alt : null,
        sortOrder: typeof row.sortOrder === "number" ? row.sortOrder : 0,
      })
    }
  })

  const announcementIds = new Set<string>()
  const parsedAnnouncements: ShopAnnouncement[] = []
  announcements.forEach((row, index) => {
    const path = `announcements[${index}]`
    if (!isObject(row)) {
      errors.push(issue(path, "type", "Annonce invalide."))
      return
    }
    unknownFields(row, ANNOUNCEMENT_FIELDS, path, errors)
    const id = requireId(row, path, errors)
    if (id && announcementIds.has(id)) errors.push(issue(`${path}.id`, "duplicate", "Identifiant déjà utilisé."))
    if (id) announcementIds.add(id)
    if (typeof row.slot !== "string" || row.slot.length === 0 || row.slot.length > 80) {
      errors.push(issue(`${path}.slot`, "type", "Emplacement invalide."))
    }
    if (typeof row.tone !== "string" || row.tone.length === 0 || row.tone.length > 40) {
      errors.push(issue(`${path}.tone`, "type", "Ton invalide."))
    }
    if (typeof row.href !== "string" || row.href.length > 500 || !row.href.startsWith("/") || row.href.startsWith("//") || row.href.includes("..")) {
      errors.push(issue(`${path}.href`, "url", "Lien d'annonce invalide."))
    }
    if (row.productId != null && (typeof row.productId !== "string" || !productIds.has(row.productId))) {
      errors.push(issue(`${path}.productId`, "relation", "Produit de l'annonce absent."))
    }
    if (row.imageUrl != null && (typeof row.imageUrl !== "string" || !isAllowedImageUrl(row.imageUrl))) {
      errors.push(issue(`${path}.imageUrl`, "url", "URL d'annonce non autorisée."))
    }
    for (const key of ["kicker", "title", "line", "cta"]) requireLocalized(row, key, path, errors, true)
    requireInt(row, "sortOrder", path, errors)
    requireBool(row, "isActive", path, errors)
    if (id && isObject(row.kicker) && isObject(row.title) && isObject(row.line) && isObject(row.cta)) {
      parsedAnnouncements.push({
        id,
        slot: String(row.slot || ""),
        tone: String(row.tone || "tws"),
        href: String(row.href || "/tritonis-shop"),
        productId: typeof row.productId === "string" ? row.productId : null,
        imageUrl: typeof row.imageUrl === "string" ? row.imageUrl : null,
        kicker: row.kicker,
        title: row.title,
        line: row.line,
        cta: row.cta,
        sortOrder: typeof row.sortOrder === "number" ? row.sortOrder : 0,
        isActive: row.isActive === true,
      })
    }
  })

  return {
    ok: errors.length === 0,
    errors,
    counts: {
      categories: categories.length,
      products: products.length,
      productImages: productImages.length,
      announcements: announcements.length,
    },
    order: ORDER,
    categories: errors.length === 0 ? ordered : [],
    products: errors.length === 0 ? parsedProducts : [],
    productImages: errors.length === 0 ? parsedImages : [],
    announcements: errors.length === 0 ? parsedAnnouncements : [],
  }
}
