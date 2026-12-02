export type Issue = { path: string; code: string; message: string }

const ICONS = ["phone", "computer", "audio", "appliance", "network", "power"] as const
const SLUG = /^[A-Za-z0-9_-]{1,120}$/
const CATEGORY_FIELDS = ["id", "slug", "icon", "name", "tagline", "description", "items", "origins", "moq", "leadTime", "sortOrder", "isActive", "parentSlug"]
const PRODUCT_FIELDS = ["id", "categorySlug", "channel", "kind", "name", "description", "spec", "specs", "moq", "priceTnd", "isActive", "sortOrder", "opsProductId"]
const IMAGE_FIELDS = ["id", "productId", "url", "alt", "sortOrder"]
const ANNOUNCEMENT_FIELDS = ["id", "slot", "tone", "href", "productId", "imageUrl", "kicker", "title", "line", "cta", "sortOrder", "isActive"]
const VEHICLE_FIELDS = ["id", "businessUnit", "channel", "brand", "model", "year", "version", "versionId", "price", "currency", "showPrices", "mileage", "fuelType", "transmission", "color", "condition", "status", "description", "descriptionIA", "images", "technicalInfo", "countryOfOrigin", "hsCode", "weight", "userId"]
const TOP_FIELDS = ["categories", "products", "productImages", "announcements", "vehicles"]
const SENSITIVE = /^(vin|chassisnumber|registrationnumber|pricinginfo|password|passwordhash|token|accesstoken|refreshtoken|customerid|sessiontoken|secret|apikey)$/i
const ORDER = [
  "1. Catégories, parents puis enfants",
  "2. Produits",
  "3. Images produit",
  "4. Annonces",
  "5. Véhicules",
]

export type AmenIcon = (typeof ICONS)[number]

export type AmenCategory = {
  id: string | null
  slug: string
  icon: AmenIcon
  name: Record<string, unknown>
  tagline: Record<string, unknown>
  description: Record<string, unknown>
  items: unknown[]
  origins: unknown[]
  moq: Record<string, unknown>
  leadTime: Record<string, unknown>
  sortOrder: number
  isActive: boolean
  parentSlug: string | null
}

export type AmenProduct = {
  id: string
  categorySlug: string
  channel: "retail" | "wholesale"
  kind: string | null
  name: Record<string, unknown>
  description: Record<string, unknown>
  spec: Record<string, unknown>
  specs: unknown[]
  moq: number
  priceTnd: number
  isActive: boolean
  sortOrder: number
}

export type AmenImage = {
  id: string
  productId: string
  url: string
  alt: string | null
  sortOrder: number
}

export type AmenAnnouncement = {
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

export type AmenVehicle = {
  id: string
  businessUnit: "AMEN"
  channel: "PUBLIC"
  brand: string
  model: string
  year: number
  version: string | null
  price: number
  currency: string
  showPrices: boolean
  mileage: number | null
  fuelType: string | null
  transmission: string | null
  color: string | null
  condition: "occasion"
  status: "AVAILABLE" | "SOLD"
  description: unknown
  descriptionIA: unknown
  images: string[]
  technicalInfo: unknown
  countryOfOrigin: string | null
  hsCode: string | null
  weight: number | null
}

export type AmenValidation = {
  ok: boolean
  errors: Issue[]
  counts: { categories: number; products: number; productImages: number; announcements: number; vehicles: number }
  order: string[]
  categories: AmenCategory[]
  products: AmenProduct[]
  productImages: AmenImage[]
  announcements: AmenAnnouncement[]
  vehicles: AmenVehicle[]
}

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
    return host === "blob.vercel-storage.com" || host.endsWith(".blob.vercel-storage.com")
  } catch {
    return false
  }
}

function isLocalPath(url: string, max: number) {
  return url.length > 0 && url.length <= max && url.startsWith("/") && !url.startsWith("//") && !url.includes("..") && !url.includes("\\")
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

function optionalId(row: Record<string, unknown>, path: string, errors: Issue[]) {
  if (!("id" in row) || row.id == null) return ""
  if (typeof row.id !== "string" || row.id.length === 0 || row.id.length > 191) {
    errors.push(issue(`${path}.id`, "id", "Identifiant invalide."))
    return ""
  }
  return row.id
}

function requireId(row: Record<string, unknown>, path: string, errors: Issue[]) {
  const id = optionalId(row, path, errors)
  if (!("id" in row) || row.id == null) errors.push(issue(`${path}.id`, "id", "Identifiant invalide."))
  return id
}

function requireObject(row: Record<string, unknown>, key: string, path: string, errors: Issue[]) {
  if (!isObject(row[key])) errors.push(issue(`${path}.${key}`, "type", "Objet JSON manquant."))
}

function readInt(row: Record<string, unknown>, key: string, path: string, errors: Issue[], fallback = 0) {
  if (!(key in row) || row[key] == null) return fallback
  const value = row[key]
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    errors.push(issue(`${path}.${key}`, "type", "Nombre entier invalide."))
    return fallback
  }
  return value
}

function readBool(row: Record<string, unknown>, key: string, path: string, errors: Issue[], fallback: boolean) {
  if (!(key in row) || row[key] == null) return fallback
  if (typeof row[key] !== "boolean") {
    errors.push(issue(`${path}.${key}`, "type", "Booléen invalide."))
    return fallback
  }
  return row[key] === true
}

function readText(row: Record<string, unknown>, key: string, path: string, errors: Issue[], max = 191) {
  if (!(key in row) || row[key] == null) return null
  const value = row[key]
  if (typeof value !== "string" || value.length > max) {
    errors.push(issue(`${path}.${key}`, "type", "Texte invalide."))
    return null
  }
  return value
}

function readJson(row: Record<string, unknown>, key: string, path: string, errors: Issue[]) {
  if (!(key in row) || row[key] == null) return null
  if (typeof row[key] === "object") return row[key]
  errors.push(issue(`${path}.${key}`, "type", "JSON invalide."))
  return null
}

function refuseImportedNull(row: Record<string, unknown>, key: string, path: string, errors: Issue[]) {
  if (key in row && row[key] != null) errors.push(issue(`${path}.${key}`, "private", "Ce champ ne peut pas être importé."))
}

function orderCategories(rows: AmenCategory[], errors: Issue[]) {
  const bySlug = new Map(rows.map((row) => [row.slug, row]))
  const ordered: AmenCategory[] = []
  const seen = new Set<string>()
  const visit = (row: AmenCategory, stack: string[]) => {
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

export function validateAmenPublicCatalog(input: unknown): AmenValidation {
  const errors: Issue[] = []
  const empty = (): AmenValidation => ({
    ok: false,
    errors,
    counts: { categories: 0, products: 0, productImages: 0, announcements: 0, vehicles: 0 },
    order: ORDER,
    categories: [],
    products: [],
    productImages: [],
    announcements: [],
    vehicles: [],
  })
  if (!isObject(input)) {
    errors.push(issue("$", "type", "L'export doit être un objet."))
    return empty()
  }
  walkSensitive(input, "$", errors)
  unknownFields(input, TOP_FIELDS, "$", errors)

  const categories = Array.isArray(input.categories) ? input.categories : null
  const products = Array.isArray(input.products) ? input.products : null
  const productImages = Array.isArray(input.productImages) ? input.productImages : null
  const vehicles = Array.isArray(input.vehicles) ? input.vehicles : null
  const announcements = !("announcements" in input) || input.announcements == null
    ? []
    : Array.isArray(input.announcements) ? input.announcements : null
  if (!categories || !products || !productImages || !vehicles || !announcements) {
    errors.push(issue("$", "collections", "Les collections du catalogue public sont incomplètes."))
    return empty()
  }

  const slugs = new Set<string>()
  const categoryIds = new Set<string>()
  const parsedCategories: AmenCategory[] = []
  categories.forEach((row, index) => {
    const path = `categories[${index}]`
    if (!isObject(row)) {
      errors.push(issue(path, "type", "Catégorie invalide."))
      return
    }
    unknownFields(row, CATEGORY_FIELDS, path, errors)
    const id = optionalId(row, path, errors)
    if (id && categoryIds.has(id)) errors.push(issue(`${path}.id`, "duplicate", "Identifiant déjà utilisé."))
    if (id) categoryIds.add(id)
    const slug = typeof row.slug === "string" ? row.slug : ""
    if (!SLUG.test(slug)) errors.push(issue(`${path}.slug`, "slug", "Slug de catégorie invalide."))
    else if (slugs.has(slug)) errors.push(issue(`${path}.slug`, "duplicate", "Slug déjà utilisé."))
    else slugs.add(slug)
    const icon = typeof row.icon === "string" && (ICONS as readonly string[]).includes(row.icon) ? row.icon as AmenIcon : ""
    if (!icon) errors.push(issue(`${path}.icon`, "enum", "Icône de catégorie refusée."))
    requireObject(row, "name", path, errors)
    requireObject(row, "tagline", path, errors)
    requireObject(row, "description", path, errors)
    requireObject(row, "moq", path, errors)
    requireObject(row, "leadTime", path, errors)
    if (!Array.isArray(row.items)) errors.push(issue(`${path}.items`, "type", "La liste d'articles doit être un tableau."))
    if (!Array.isArray(row.origins)) errors.push(issue(`${path}.origins`, "type", "La liste d'origines doit être un tableau."))
    if (typeof row.parentSlug === "string" && row.parentSlug === slug) {
      errors.push(issue(`${path}.parentSlug`, "cycle", "Une catégorie ne peut pas être son propre parent."))
    } else if (row.parentSlug != null && typeof row.parentSlug !== "string") {
      errors.push(issue(`${path}.parentSlug`, "type", "Parent invalide."))
    }
    if (slug && icon && isObject(row.name) && isObject(row.tagline) && isObject(row.description) && isObject(row.moq) && isObject(row.leadTime) && Array.isArray(row.items) && Array.isArray(row.origins)) {
      parsedCategories.push({
        id: id || null,
        slug,
        icon,
        name: row.name,
        tagline: row.tagline,
        description: row.description,
        items: row.items,
        origins: row.origins,
        moq: row.moq,
        leadTime: row.leadTime,
        sortOrder: readInt(row, "sortOrder", path, errors),
        isActive: readBool(row, "isActive", path, errors, true),
        parentSlug: typeof row.parentSlug === "string" ? row.parentSlug : null,
      })
    }
  })
  const ordered = orderCategories(parsedCategories, errors)

  const productIds = new Set<string>()
  const parsedProducts: AmenProduct[] = []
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
    let channel: "retail" | "wholesale" = "retail"
    if (row.channel != null && row.channel !== "retail" && row.channel !== "wholesale") {
      errors.push(issue(`${path}.channel`, "enum", "Canal refusé."))
    } else if (row.channel === "wholesale") channel = "wholesale"
    refuseImportedNull(row, "opsProductId", path, errors)
    requireObject(row, "name", path, errors)
    requireObject(row, "description", path, errors)
    requireObject(row, "spec", path, errors)
    if (!Array.isArray(row.specs)) errors.push(issue(`${path}.specs`, "type", "Les spécifications doivent être un tableau."))
    if (typeof row.priceTnd !== "number" || !Number.isFinite(row.priceTnd) || row.priceTnd < 0) {
      errors.push(issue(`${path}.priceTnd`, "type", "Prix invalide."))
    }
    if (id && typeof row.categorySlug === "string" && isObject(row.name) && isObject(row.description) && isObject(row.spec) && Array.isArray(row.specs)) {
      parsedProducts.push({
        id,
        categorySlug: row.categorySlug,
        channel,
        kind: readText(row, "kind", path, errors),
        name: row.name,
        description: row.description,
        spec: row.spec,
        specs: row.specs,
        moq: readInt(row, "moq", path, errors, 1),
        priceTnd: typeof row.priceTnd === "number" ? row.priceTnd : 0,
        isActive: readBool(row, "isActive", path, errors, true),
        sortOrder: readInt(row, "sortOrder", path, errors),
      })
    }
  })

  const imageIds = new Set<string>()
  const parsedImages: AmenImage[] = []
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
    if (id && typeof row.productId === "string" && typeof row.url === "string") {
      parsedImages.push({
        id,
        productId: row.productId,
        url: row.url,
        alt: readText(row, "alt", path, errors, 300),
        sortOrder: readInt(row, "sortOrder", path, errors),
      })
    }
  })

  const announcementIds = new Set<string>()
  const parsedAnnouncements: AmenAnnouncement[] = []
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
    if (row.tone != null && (typeof row.tone !== "string" || row.tone.length === 0 || row.tone.length > 40)) {
      errors.push(issue(`${path}.tone`, "type", "Ton invalide."))
    }
    if (row.href != null && (typeof row.href !== "string" || !isLocalPath(row.href, 500))) {
      errors.push(issue(`${path}.href`, "url", "Lien d'annonce invalide."))
    }
    if (row.productId != null && (typeof row.productId !== "string" || !productIds.has(row.productId))) {
      errors.push(issue(`${path}.productId`, "relation", "Produit de l'annonce absent."))
    }
    if (row.imageUrl != null && (typeof row.imageUrl !== "string" || !isAllowedImageUrl(row.imageUrl))) {
      errors.push(issue(`${path}.imageUrl`, "url", "URL d'annonce non autorisée."))
    }
    for (const key of ["kicker", "title", "line", "cta"]) requireObject(row, key, path, errors)
    if (id && typeof row.slot === "string" && isObject(row.kicker) && isObject(row.title) && isObject(row.line) && isObject(row.cta)) {
      parsedAnnouncements.push({
        id,
        slot: row.slot,
        tone: typeof row.tone === "string" ? row.tone : "tws",
        href: typeof row.href === "string" ? row.href : "/gros",
        productId: typeof row.productId === "string" ? row.productId : null,
        imageUrl: typeof row.imageUrl === "string" ? row.imageUrl : null,
        kicker: row.kicker,
        title: row.title,
        line: row.line,
        cta: row.cta,
        sortOrder: readInt(row, "sortOrder", path, errors),
        isActive: readBool(row, "isActive", path, errors, true),
      })
    }
  })

  const vehicleIds = new Set<string>()
  const parsedVehicles: AmenVehicle[] = []
  vehicles.forEach((row, index) => {
    const path = `vehicles[${index}]`
    if (!isObject(row)) {
      errors.push(issue(path, "type", "Véhicule invalide."))
      return
    }
    unknownFields(row, VEHICLE_FIELDS, path, errors)
    const id = requireId(row, path, errors)
    if (id && vehicleIds.has(id)) errors.push(issue(`${path}.id`, "duplicate", "Identifiant déjà utilisé."))
    if (id) vehicleIds.add(id)
    if (row.businessUnit !== "AMEN" || row.channel !== "PUBLIC") {
      errors.push(issue(path, "classification", "Seuls les véhicules AMEN publics sont acceptés."))
    }
    if (row.condition !== "occasion") errors.push(issue(`${path}.condition`, "enum", "Condition refusée."))
    if (row.status !== "AVAILABLE" && row.status !== "SOLD") {
      errors.push(issue(`${path}.status`, "enum", "Statut public refusé pour cette condition."))
    }
    refuseImportedNull(row, "userId", path, errors)
    refuseImportedNull(row, "versionId", path, errors)
    if (typeof row.brand !== "string" || typeof row.model !== "string" || row.brand.length === 0 || row.model.length === 0 || row.brand.length > 191 || row.model.length > 191) {
      errors.push(issue(path, "required", "Marque ou modèle manquant."))
    }
    if (typeof row.year !== "number" || !Number.isInteger(row.year) || row.year < 1900 || row.year > 2100) {
      errors.push(issue(`${path}.year`, "type", "Année invalide."))
    }
    if (typeof row.price !== "number" || !Number.isFinite(row.price) || row.price < 0) {
      errors.push(issue(`${path}.price`, "type", "Prix invalide."))
    }
    const currency = !("currency" in row) || row.currency == null ? "USD" : row.currency
    if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) {
      errors.push(issue(`${path}.currency`, "type", "Devise invalide."))
    }
    if ("mileage" in row && row.mileage != null && (typeof row.mileage !== "number" || !Number.isInteger(row.mileage) || row.mileage < 0)) {
      errors.push(issue(`${path}.mileage`, "type", "Kilométrage invalide."))
    }
    if ("weight" in row && row.weight != null && (typeof row.weight !== "number" || !Number.isFinite(row.weight) || row.weight < 0)) {
      errors.push(issue(`${path}.weight`, "type", "Poids invalide."))
    }
    const images = !("images" in row) || row.images == null ? [] : row.images
    if (!Array.isArray(images) || images.some((url) => typeof url !== "string" || !isAllowedImageUrl(url))) {
      errors.push(issue(`${path}.images`, "url", "URL d'image non autorisée."))
    }
    if (id && row.businessUnit === "AMEN" && row.channel === "PUBLIC" && row.condition === "occasion" && (row.status === "AVAILABLE" || row.status === "SOLD") && typeof row.brand === "string" && typeof row.model === "string") {
      parsedVehicles.push({
        id,
        businessUnit: "AMEN",
        channel: "PUBLIC",
        brand: row.brand,
        model: row.model,
        year: typeof row.year === "number" ? row.year : 0,
        version: readText(row, "version", path, errors),
        price: typeof row.price === "number" ? row.price : 0,
        currency: typeof currency === "string" ? currency : "USD",
        showPrices: readBool(row, "showPrices", path, errors, true),
        mileage: typeof row.mileage === "number" ? row.mileage : null,
        fuelType: readText(row, "fuelType", path, errors, 80),
        transmission: readText(row, "transmission", path, errors, 80),
        color: readText(row, "color", path, errors, 80),
        condition: "occasion",
        status: row.status,
        description: readJson(row, "description", path, errors),
        descriptionIA: readJson(row, "descriptionIA", path, errors),
        images: Array.isArray(images) ? images.filter((url): url is string => typeof url === "string") : [],
        technicalInfo: readJson(row, "technicalInfo", path, errors),
        countryOfOrigin: readText(row, "countryOfOrigin", path, errors, 80),
        hsCode: readText(row, "hsCode", path, errors, 40),
        weight: typeof row.weight === "number" ? row.weight : null,
      })
    }
  })

  const ok = errors.length === 0
  return {
    ok,
    errors,
    counts: {
      categories: categories.length,
      products: products.length,
      productImages: productImages.length,
      announcements: announcements.length,
      vehicles: vehicles.length,
    },
    order: ORDER,
    categories: ok ? ordered : [],
    products: ok ? parsedProducts : [],
    productImages: ok ? parsedImages : [],
    announcements: ok ? parsedAnnouncements : [],
    vehicles: ok ? parsedVehicles : [],
  }
}
