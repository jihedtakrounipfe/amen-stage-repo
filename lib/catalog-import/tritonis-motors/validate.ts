export type Issue = { path: string; code: string; message: string }

const NEUF_STATUSES = ["AVAILABLE", "SOLD_OUT", "INCOMING"]
const OCCASION_STATUSES = ["AVAILABLE", "SOLD"]
const ARTICLE_CATEGORIES = ["NOUVEAUTES", "CONSEILS_ACHAT", "ACTUALITES_MARCHE", "GUIDES_PRATIQUES", "REGLEMENTATION", "FISCAL", "OPPORTUNITES", "CONSEILS"]
const VEHICLE_FIELDS = ["id", "businessUnit", "channel", "brand", "model", "year", "version", "versionId", "price", "currency", "showPrices", "mileage", "fuelType", "transmission", "color", "condition", "status", "description", "images", "technicalInfo", "countryOfOrigin", "hsCode", "weight"]
const ARTICLE_FIELDS = ["id", "businessUnit", "title", "slug", "excerpt", "content", "image", "category", "status", "author", "publishedAt"]
const TESTIMONIAL_FIELDS = ["id", "businessUnit", "author", "role", "text", "rating", "initials", "sortOrder", "isActive"]
const TOP_FIELDS = ["vehicles", "articles", "testimonials"]
const SENSITIVE = /^(vin|chassisnumber|registrationnumber|pricinginfo|password|passwordhash|token|accesstoken|refreshtoken|customerid|sessiontoken|secret|apikey|userid|email|phone|descriptionia)$/i

const ORDER = ["1. Véhicules publics TRADING", "2. Articles publiés", "3. Témoignages publics"]

export type MotorsVehicle = {
  id: string
  businessUnit: "TRADING"
  channel: "PUBLIC"
  brand: string
  model: string
  year: number
  version: string | null
  versionId: null
  price: number
  currency: string
  showPrices: boolean
  mileage: number | null
  fuelType: string | null
  transmission: string | null
  color: string | null
  condition: "neuf" | "occasion"
  status: string
  description: unknown
  images: string[]
  technicalInfo: unknown
  countryOfOrigin: string | null
  hsCode: string | null
  weight: number | null
}

export type MotorsArticle = {
  id: string
  businessUnit: "TRADING"
  title: Record<string, unknown>
  slug: string
  excerpt: Record<string, unknown> | null
  content: Record<string, unknown>
  image: string | null
  category: string
  status: "PUBLISHED"
  author: string | null
  publishedAt: string | null
}

export type MotorsTestimonial = {
  id: string
  businessUnit: "TRADING"
  author: Record<string, unknown>
  role: Record<string, unknown> | null
  text: Record<string, unknown>
  rating: number
  initials: string | null
  sortOrder: number
  isActive: true
}

export type MotorsValidation = {
  ok: boolean
  errors: Issue[]
  counts: { vehicles: number; articles: number; testimonials: number; neuf: number; occasion: number }
  order: string[]
  vehicles: MotorsVehicle[]
  articles: MotorsArticle[]
  testimonials: MotorsTestimonial[]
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

function optionalString(row: Record<string, unknown>, key: string, path: string, errors: Issue[], max = 500) {
  const value = row[key]
  if (value == null) return
  if (typeof value !== "string" || value.length > max) errors.push(issue(`${path}.${key}`, "type", "Texte invalide."))
}

export function validateTritonisMotorsExport(input: unknown): MotorsValidation {
  const errors: Issue[] = []
  const empty: MotorsValidation = {
    ok: false,
    errors,
    counts: { vehicles: 0, articles: 0, testimonials: 0, neuf: 0, occasion: 0 },
    order: ORDER,
    vehicles: [],
    articles: [],
    testimonials: [],
  }
  if (!isObject(input)) {
    errors.push(issue("$", "type", "L'export doit être un objet."))
    return empty
  }
  walkSensitive(input, "$", errors)
  unknownFields(input, TOP_FIELDS, "$", errors)
  const vehicles = Array.isArray(input.vehicles) ? input.vehicles : null
  const articles = Array.isArray(input.articles) ? input.articles : null
  const testimonials = Array.isArray(input.testimonials) ? input.testimonials : null
  if (!vehicles || !articles || !testimonials) {
    errors.push(issue("$", "collections", "Les trois collections sont obligatoires."))
    return empty
  }

  const vehicleIds = new Set<string>()
  const parsedVehicles: MotorsVehicle[] = []
  let neuf = 0
  let occasion = 0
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
    if (row.businessUnit !== "TRADING" || row.channel !== "PUBLIC") {
      errors.push(issue(path, "classification", "Seuls les véhicules TRADING publics sont acceptés."))
    }
    const condition = row.condition === "neuf" || row.condition === "occasion" ? row.condition : ""
    if (!condition) errors.push(issue(`${path}.condition`, "enum", "Condition refusée."))
    const allowed = condition === "neuf" ? NEUF_STATUSES : OCCASION_STATUSES
    if (typeof row.status !== "string" || !allowed.includes(row.status)) {
      errors.push(issue(`${path}.status`, "enum", "Statut public refusé pour cette condition."))
    }
    if (row.versionId != null) errors.push(issue(`${path}.versionId`, "private", "La version interne doit rester nulle."))
    if (typeof row.brand !== "string" || typeof row.model !== "string" || row.brand.length === 0 || row.model.length === 0) {
      errors.push(issue(path, "required", "Marque ou modèle manquant."))
    }
    if (typeof row.year !== "number" || !Number.isInteger(row.year) || row.year < 1900 || row.year > 2100) {
      errors.push(issue(`${path}.year`, "type", "Année invalide."))
    }
    if (typeof row.price !== "number" || !Number.isFinite(row.price) || row.price < 0) {
      errors.push(issue(`${path}.price`, "type", "Prix invalide."))
    }
    if (typeof row.currency !== "string" || !/^[A-Z]{3}$/.test(row.currency)) {
      errors.push(issue(`${path}.currency`, "type", "Devise invalide."))
    }
    if (typeof row.showPrices !== "boolean") errors.push(issue(`${path}.showPrices`, "type", "Affichage du prix invalide."))
    if (row.mileage != null && (typeof row.mileage !== "number" || !Number.isInteger(row.mileage) || row.mileage < 0)) {
      errors.push(issue(`${path}.mileage`, "type", "Kilométrage invalide."))
    }
    if (row.weight != null && (typeof row.weight !== "number" || !Number.isFinite(row.weight) || row.weight < 0)) {
      errors.push(issue(`${path}.weight`, "type", "Poids invalide."))
    }
    optionalString(row, "version", path, errors, 191)
    optionalString(row, "fuelType", path, errors, 80)
    optionalString(row, "transmission", path, errors, 80)
    optionalString(row, "color", path, errors, 80)
    optionalString(row, "countryOfOrigin", path, errors, 80)
    optionalString(row, "hsCode", path, errors, 40)
    if (row.description != null && typeof row.description !== "object") errors.push(issue(`${path}.description`, "type", "Description invalide."))
    if (row.technicalInfo != null && typeof row.technicalInfo !== "object") errors.push(issue(`${path}.technicalInfo`, "type", "Fiche technique invalide."))
    if (!Array.isArray(row.images) || row.images.some((url) => typeof url !== "string" || !isAllowedImageUrl(url))) {
      errors.push(issue(`${path}.images`, "url", "Les images du véhicule doivent être des URL autorisées."))
    }
    if (condition === "neuf") neuf += 1
    if (condition === "occasion") occasion += 1
    if (id && condition && typeof row.brand === "string" && typeof row.model === "string") {
      parsedVehicles.push({
        id,
        businessUnit: "TRADING",
        channel: "PUBLIC",
        brand: row.brand,
        model: row.model,
        year: typeof row.year === "number" ? row.year : 0,
        version: typeof row.version === "string" ? row.version : null,
        versionId: null,
        price: typeof row.price === "number" ? row.price : 0,
        currency: typeof row.currency === "string" ? row.currency : "USD",
        showPrices: row.showPrices === true,
        mileage: typeof row.mileage === "number" ? row.mileage : null,
        fuelType: typeof row.fuelType === "string" ? row.fuelType : null,
        transmission: typeof row.transmission === "string" ? row.transmission : null,
        color: typeof row.color === "string" ? row.color : null,
        condition,
        status: String(row.status),
        description: row.description ?? null,
        images: Array.isArray(row.images) ? row.images.filter((url): url is string => typeof url === "string") : [],
        technicalInfo: row.technicalInfo ?? null,
        countryOfOrigin: typeof row.countryOfOrigin === "string" ? row.countryOfOrigin : null,
        hsCode: typeof row.hsCode === "string" ? row.hsCode : null,
        weight: typeof row.weight === "number" ? row.weight : null,
      })
    }
  })

  const articleIds = new Set<string>()
  const articleSlugs = new Set<string>()
  const parsedArticles: MotorsArticle[] = []
  articles.forEach((row, index) => {
    const path = `articles[${index}]`
    if (!isObject(row)) {
      errors.push(issue(path, "type", "Article invalide."))
      return
    }
    unknownFields(row, ARTICLE_FIELDS, path, errors)
    const id = requireId(row, path, errors)
    if (id && articleIds.has(id)) errors.push(issue(`${path}.id`, "duplicate", "Identifiant déjà utilisé."))
    if (id) articleIds.add(id)
    if (row.businessUnit !== "TRADING" || row.status !== "PUBLISHED") {
      errors.push(issue(path, "publication", "Seuls les articles TRADING publiés sont acceptés."))
    }
    if (typeof row.slug !== "string" || row.slug.length === 0 || row.slug.length > 191) {
      errors.push(issue(`${path}.slug`, "slug", "Slug d'article invalide."))
    } else if (articleSlugs.has(row.slug)) errors.push(issue(`${path}.slug`, "duplicate", "Slug déjà utilisé."))
    else articleSlugs.add(row.slug)
    if (!isObject(row.title) || !isObject(row.content)) errors.push(issue(path, "required", "Titre ou contenu manquant."))
    if (row.excerpt != null && !isObject(row.excerpt)) errors.push(issue(`${path}.excerpt`, "type", "Résumé invalide."))
    if (typeof row.category !== "string" || !ARTICLE_CATEGORIES.includes(row.category)) {
      errors.push(issue(`${path}.category`, "enum", "Catégorie d'article refusée."))
    }
    if (row.image != null && (typeof row.image !== "string" || !isAllowedImageUrl(row.image))) {
      errors.push(issue(`${path}.image`, "url", "Image d'article non autorisée."))
    }
    optionalString(row, "author", path, errors, 191)
    if (row.publishedAt != null && (typeof row.publishedAt !== "string" || Number.isNaN(Date.parse(row.publishedAt)))) {
      errors.push(issue(`${path}.publishedAt`, "type", "Date de publication invalide."))
    }
    if (id && typeof row.slug === "string" && isObject(row.title) && isObject(row.content) && typeof row.category === "string") {
      parsedArticles.push({
        id,
        businessUnit: "TRADING",
        title: row.title,
        slug: row.slug,
        excerpt: isObject(row.excerpt) ? row.excerpt : null,
        content: row.content,
        image: typeof row.image === "string" ? row.image : null,
        category: row.category,
        status: "PUBLISHED",
        author: typeof row.author === "string" ? row.author : null,
        publishedAt: typeof row.publishedAt === "string" ? row.publishedAt : null,
      })
    }
  })

  const testimonialIds = new Set<string>()
  const parsedTestimonials: MotorsTestimonial[] = []
  testimonials.forEach((row, index) => {
    const path = `testimonials[${index}]`
    if (!isObject(row)) {
      errors.push(issue(path, "type", "Témoignage invalide."))
      return
    }
    unknownFields(row, TESTIMONIAL_FIELDS, path, errors)
    const id = requireId(row, path, errors)
    if (id && testimonialIds.has(id)) errors.push(issue(`${path}.id`, "duplicate", "Identifiant déjà utilisé."))
    if (id) testimonialIds.add(id)
    if (row.businessUnit !== "TRADING" || row.isActive !== true) {
      errors.push(issue(path, "publication", "Seuls les témoignages TRADING publics sont acceptés."))
    }
    if (!isObject(row.author) || !isObject(row.text)) errors.push(issue(path, "required", "Auteur ou texte manquant."))
    if (row.role != null && !isObject(row.role)) errors.push(issue(`${path}.role`, "type", "Rôle invalide."))
    if (typeof row.rating !== "number" || !Number.isInteger(row.rating) || row.rating < 1 || row.rating > 5) {
      errors.push(issue(`${path}.rating`, "type", "Note invalide."))
    }
    optionalString(row, "initials", path, errors, 8)
    if (typeof row.sortOrder !== "number" || !Number.isInteger(row.sortOrder)) {
      errors.push(issue(`${path}.sortOrder`, "type", "Ordre invalide."))
    }
    if (id && isObject(row.author) && isObject(row.text)) {
      parsedTestimonials.push({
        id,
        businessUnit: "TRADING",
        author: row.author,
        role: isObject(row.role) ? row.role : null,
        text: row.text,
        rating: typeof row.rating === "number" ? row.rating : 5,
        initials: typeof row.initials === "string" ? row.initials : null,
        sortOrder: typeof row.sortOrder === "number" ? row.sortOrder : 0,
        isActive: true,
      })
    }
  })

  return {
    ok: errors.length === 0,
    errors,
    counts: { vehicles: vehicles.length, articles: articles.length, testimonials: testimonials.length, neuf, occasion },
    order: ORDER,
    vehicles: errors.length === 0 ? parsedVehicles : [],
    articles: errors.length === 0 ? parsedArticles : [],
    testimonials: errors.length === 0 ? parsedTestimonials : [],
  }
}
