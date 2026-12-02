/**
 * Catalogue Amen Shop — électronique et petit électroménager en gros.
 */

import { productMatchesSpecFilters } from "@/lib/shop-catalog-filters"
import { expandCategorySlugs } from "@/lib/shop-category-tree"

export type ShopLocale = "fr" | "en" | "ar"

export type ShopText = Record<ShopLocale, string>

export type ShopCategoryIcon =
  | "phone"
  | "computer"
  | "audio"
  | "appliance"
  | "network"
  | "power"

export const SHOP_ICON_TINT: Record<ShopCategoryIcon, string> = {
  phone: "tint-orange",
  computer: "tint-orange",
  audio: "tint-rose",
  appliance: "tint-amber",
  network: "tint-amber",
  power: "tint-orange",
}

export type ShopCategory = {
  slug: string
  icon: ShopCategoryIcon
  name: ShopText
  tagline: ShopText
  description: ShopText
  items: ShopText[]
  origins: ShopText[]
  moq: ShopText
  leadTime: ShopText
  parentSlug?: string | null
}

const CHINA = [
  { fr: "Chine", en: "China", ar: "الصين" },
  { fr: "Émirats arabes unis", en: "United Arab Emirates", ar: "الإمارات" },
  { fr: "Turquie", en: "Türkiye", ar: "تركيا" },
] as const

export const SHOP_CATEGORIES: ShopCategory[] = [
  {
    slug: "telephonie",
    icon: "phone",
    name: { fr: "Téléphonie & accessoires", en: "Phones & accessories", ar: "هواتف وملحقات" },
    tagline: { fr: "Smartphones, audio, charge", en: "Smartphones, audio, charging", ar: "هواتف، صوت، شحن" },
    description: {
      fr: "Smartphones et accessoires en volume pour revendeurs : écouteurs, batteries externes, chargeurs. Lots carton, normes CE.",
      en: "Smartphones and accessories in volume for resellers: earbuds, power banks, chargers. Carton lots, CE standards.",
      ar: "هواتف وملحقات بالجملة للموزعين: سماعات، بطاريات، شواحن. حصص كرتون بمعايير CE.",
    },
    items: [
      { fr: "Smartphones", en: "Smartphones", ar: "هواتف ذكية" },
      { fr: "Écouteurs TWS", en: "TWS earbuds", ar: "سماعات TWS" },
      { fr: "Batteries externes", en: "Power banks", ar: "بطاريات خارجية" },
      { fr: "Chargeurs & câbles", en: "Chargers & cables", ar: "شواحن وكوابل" },
    ],
    origins: [...CHINA],
    moq: { fr: "Dès 20 pièces", en: "From 20 units", ar: "انطلاقاً من 20 قطعة" },
    leadTime: { fr: "3 à 6 semaines", en: "3 to 6 weeks", ar: "من 3 إلى 6 أسابيع" },
  },
  {
    slug: "informatique",
    icon: "computer",
    name: { fr: "Informatique", en: "IT & computers", ar: "إعلامية" },
    tagline: { fr: "PC, écrans, stockage", en: "PCs, displays, storage", ar: "حواسيب، شاشات، تخزين" },
    description: {
      fr: "Portables, écrans, SSD et périphériques pour revendeurs IT et entreprises. Configurations standard, lots carton.",
      en: "Laptops, monitors, SSDs and peripherals for IT resellers and companies. Standard configs, carton lots.",
      ar: "حواسيب محمولة وشاشات وSSD وملحقات لموزعي الإعلامية والشركات.",
    },
    items: [
      { fr: "PC portables", en: "Laptops", ar: "حواسيب محمولة" },
      { fr: "Écrans", en: "Monitors", ar: "شاشات" },
      { fr: "SSD & clés USB", en: "SSDs & USB drives", ar: "SSD وUSB" },
      { fr: "Claviers & souris", en: "Keyboards & mice", ar: "لوحات فئران" },
    ],
    origins: [...CHINA],
    moq: { fr: "Dès 5 pièces", en: "From 5 units", ar: "انطلاقاً من 5 قطع" },
    leadTime: { fr: "3 à 6 semaines", en: "3 to 6 weeks", ar: "من 3 إلى 6 أسابيع" },
  },
  {
    slug: "audio-tv",
    icon: "audio",
    name: { fr: "Audio & TV", en: "Audio & TV", ar: "صوت وتلفاز" },
    tagline: { fr: "Casques, enceintes, téléviseurs", en: "Headphones, speakers, TVs", ar: "سماعات، مكبرات، تلفزات" },
    description: {
      fr: "TV LED, barres de son, casques et enceintes Bluetooth pour magasins et e-commerçants.",
      en: "LED TVs, soundbars, headphones and Bluetooth speakers for shops and e-commerce.",
      ar: "تلفزات LED وبارات صوت وسماعات مكبرات بلوتوث للمتاجر والتجارة الإلكترونية.",
    },
    items: [
      { fr: "Téléviseurs Smart", en: "Smart TVs", ar: "تلفزات ذكية" },
      { fr: "Barres de son", en: "Soundbars", ar: "بارات صوت" },
      { fr: "Casques Bluetooth", en: "Bluetooth headphones", ar: "سماعات بلوتوث" },
      { fr: "Enceintes portables", en: "Portable speakers", ar: "مكبرات محمولة" },
    ],
    origins: [...CHINA],
    moq: { fr: "Dès 4 pièces", en: "From 4 units", ar: "انطلاقاً من 4 قطع" },
    leadTime: { fr: "4 à 7 semaines", en: "4 to 7 weeks", ar: "من 4 إلى 7 أسابيع" },
  },
  {
    slug: "electromenager",
    icon: "appliance",
    name: { fr: "Petit électroménager", en: "Small appliances", ar: "أجهزة منزلية صغيرة" },
    tagline: { fr: "Friteuses, aspirateurs, ventilation", en: "Air fryers, vacuums, fans", ar: "قلايات، مكانس، مراوح" },
    description: {
      fr: "Petit électroménager électronique pour revendeurs : airfryer, aspirateurs, ventilateurs. 220 V, prises UE.",
      en: "Small electronic appliances for resellers: air fryers, vacuums, fans. 220 V, EU plugs.",
      ar: "أجهزة منزلية صغيرة للموزعين: قلايات هواء، مكانس، مراوح. 220 فولت، فيش أوروبي.",
    },
    items: [
      { fr: "Friteuses à air", en: "Air fryers", ar: "قلايات هواء" },
      { fr: "Aspirateurs", en: "Vacuum cleaners", ar: "مكانس" },
      { fr: "Robots aspirateurs", en: "Robot vacuums", ar: "مكانس روبوت" },
      { fr: "Ventilateurs", en: "Fans", ar: "مراوح" },
    ],
    origins: [...CHINA],
    moq: { fr: "Dès 6 pièces", en: "From 6 units", ar: "انطلاقاً من 6 قطع" },
    leadTime: { fr: "4 à 8 semaines", en: "4 to 8 weeks", ar: "من 4 إلى 8 أسابيع" },
  },
  {
    slug: "reseaux-securite",
    icon: "network",
    name: { fr: "Réseaux & sécurité", en: "Network & security", ar: "شبكات وأمن" },
    tagline: { fr: "Wi-Fi, caméras, onduleurs", en: "Wi-Fi, cameras, UPS", ar: "واي فاي، كاميرات، UPS" },
    description: {
      fr: "Routeurs, caméras IP et onduleurs pour installateurs et revendeurs de matériel réseau.",
      en: "Routers, IP cameras and UPS units for installers and network resellers.",
      ar: "راوترات وكاميرات IP ومنظمات جهد للمركبين وموزعي الشبكات.",
    },
    items: [
      { fr: "Routeurs Wi-Fi 6", en: "Wi-Fi 6 routers", ar: "راوترات Wi-Fi 6" },
      { fr: "Caméras IP", en: "IP cameras", ar: "كاميرات IP" },
      { fr: "Onduleurs", en: "UPS", ar: "منظمات جهد" },
      { fr: "Webcams", en: "Webcams", ar: "كاميرات ويب" },
    ],
    origins: [...CHINA],
    moq: { fr: "Dès 10 pièces", en: "From 10 units", ar: "انطلاقاً من 10 قطع" },
    leadTime: { fr: "3 à 6 semaines", en: "3 to 6 weeks", ar: "من 3 إلى 6 أسابيع" },
  },
  {
    slug: "tablettes-gaming",
    icon: "power",
    name: { fr: "Tablettes & gaming", en: "Tablets & gaming", ar: "لوحيات وألعاب" },
    tagline: { fr: "Tablettes, manettes, LED", en: "Tablets, controllers, LED", ar: "لوحيات، أذرع، LED" },
    description: {
      fr: "Tablettes, manettes sans fil et éclairage LED pour revendeurs high-tech et gaming.",
      en: "Tablets, wireless controllers and LED lighting for tech and gaming resellers.",
      ar: "لوحيات وأذرع لاسلكية وإضاءة LED لموزعي التقنية والألعاب.",
    },
    items: [
      { fr: "Tablettes 10\"", en: "10\" tablets", ar: "لوحيات 10\"" },
      { fr: "Manettes sans fil", en: "Wireless controllers", ar: "أذرع لاسلكية" },
      { fr: "Ampoules LED", en: "LED bulbs", ar: "لمبات LED" },
      { fr: "Disques externes", en: "External drives", ar: "أقراص خارجية" },
    ],
    origins: [...CHINA],
    moq: { fr: "Dès 10 pièces", en: "From 10 units", ar: "انطلاقاً من 10 قطع" },
    leadTime: { fr: "3 à 6 semaines", en: "3 to 6 weeks", ar: "من 3 إلى 6 أسابيع" },
  },
]

export function normalizeShopLocale(locale?: string | null): ShopLocale {
  if (locale === "en" || locale === "ar") return locale
  return "fr"
}

export function pickShopText(text: ShopText, locale?: string | null) {
  return text[normalizeShopLocale(locale)]
}

export function getShopCategory(slug: string) {
  return SHOP_CATEGORIES.find((category) => category.slug === slug)
}

export function listShopCategories() {
  return SHOP_CATEGORIES
}

export function searchShopCategories(query: string, locale?: string | null) {
  const term = query.trim().toLowerCase()
  if (!term) return SHOP_CATEGORIES
  const loc = normalizeShopLocale(locale)
  return SHOP_CATEGORIES.filter((category) => {
    const haystack = [
      category.name[loc],
      category.tagline[loc],
      category.description[loc],
      ...category.items.map((item) => item[loc]),
      ...category.origins.map((origin) => origin[loc]),
    ]
      .join(" ")
      .toLowerCase()
    return haystack.includes(term)
  })
}

export type ShopProductChannel = "retail" | "wholesale"

export type ShopProductDetail = {
  label: ShopText
  value: ShopText
}

export type ShopProduct = {
  id: string
  categorySlug: string
  channel: ShopProductChannel
  kind?: string
  name: ShopText
  description: ShopText
  spec: ShopText
  specs: ShopProductDetail[]
  moq: number
  priceTnd: number
  image: string
  images: string[]
  isActive?: boolean
  sortOrder?: number
  createdAt?: string
}

export type ShopProductKind =
  | "smartphone"
  | "tablet"
  | "earbuds"
  | "headphones"
  | "portable-speaker"
  | "soundbar"
  | "tv"
  | "power-bank"
  | "wall-charger"
  | "laptop"
  | "monitor"
  | "keyboard-mouse"
  | "ssd"
  | "external-hdd"
  | "air-fryer"
  | "stick-vacuum"
  | "robot-vacuum"
  | "tower-fan"
  | "wifi-router"
  | "ip-camera"
  | "ups"
  | "webcam"
  | "game-controller"
  | "led-bulb"

/** Type de produit réel (pas la catégorie catalogue). */
const SHOP_PRODUCT_KIND: Record<string, ShopProductKind> = {
  "smartphone-6-128": "smartphone",
  "ecouteurs-tws": "earbuds",
  "powerbank-20000": "power-bank",
  "chargeur-65w": "wall-charger",
  "pc-portable-15": "laptop",
  "ecran-24": "monitor",
  "clavier-souris": "keyboard-mouse",
  "ssd-512": "ssd",
  "casque-bluetooth": "headphones",
  "enceinte-bt": "portable-speaker",
  "tv-43": "tv",
  "barre-son": "soundbar",
  "airfryer-5l": "air-fryer",
  "aspirateur-balai": "stick-vacuum",
  "robot-aspirateur": "robot-vacuum",
  "ventilateur-tour": "tower-fan",
  "routeur-wifi6": "wifi-router",
  "camera-ip": "ip-camera",
  "onduleur-650": "ups",
  "webcam-1080": "webcam",
  "tablette-10": "tablet",
  "manette-sans-fil": "game-controller",
  "ampoule-led-e27": "led-bulb",
  "disque-externe-1to": "external-hdd",
}

/** Types interchangeables ou très proches (même usage côté client). */
export const SHOP_SIMILAR_KINDS: Record<ShopProductKind, ShopProductKind[]> = {
  smartphone: ["tablet"],
  tablet: ["smartphone"],
  earbuds: ["headphones"],
  headphones: ["earbuds"],
  "portable-speaker": ["soundbar"],
  soundbar: ["portable-speaker", "tv"],
  tv: ["soundbar", "monitor"],
  monitor: ["tv"],
  "power-bank": ["wall-charger"],
  "wall-charger": ["power-bank"],
  ssd: ["external-hdd"],
  "external-hdd": ["ssd"],
  "stick-vacuum": ["robot-vacuum"],
  "robot-vacuum": ["stick-vacuum"],
  "ip-camera": ["webcam"],
  webcam: ["ip-camera"],
  laptop: [],
  "keyboard-mouse": [],
  "air-fryer": [],
  "tower-fan": [],
  "wifi-router": [],
  ups: [],
  "game-controller": [],
  "led-bulb": [],
}

/** Produits vendus uniquement en gros ; le reste du catalogue est au détail. */
const SHOP_WHOLESALE_IDS = new Set([
  "smartphone-6-128",
  "pc-portable-15",
  "ecran-24",
  "tv-43",
  "barre-son",
  "airfryer-5l",
  "aspirateur-balai",
  "robot-aspirateur",
  "routeur-wifi6",
  "onduleur-650",
  "tablette-10",
  "disque-externe-1to",
])

const SHOP_PRODUCTS_RAW: Omit<ShopProduct, "image" | "images" | "channel" | "description" | "specs">[] = [
  {
    id: "smartphone-6-128",
    categorySlug: "telephonie",
    name: { fr: "Smartphone 6,5\" 128 Go", en: "6.5\" 128 GB smartphone", ar: "هاتف 6.5 بوصة 128 غ" },
    spec: { fr: "4G · 6 Go RAM · double SIM", en: "4G · 6 GB RAM · dual SIM", ar: "4G · 6 غ RAM · شريحتان" },
    moq: 20,
    priceTnd: 425,
  },
  {
    id: "ecouteurs-tws",
    categorySlug: "telephonie",
    name: { fr: "Écouteurs TWS Bluetooth", en: "TWS Bluetooth earbuds", ar: "سماعات TWS بلوتوث" },
    spec: { fr: "Boîtier de charge · IPX4", en: "Charging case · IPX4", ar: "علبة شحن · IPX4" },
    moq: 50,
    priceTnd: 28,
  },
  {
    id: "powerbank-20000",
    categorySlug: "telephonie",
    name: { fr: "Batterie externe 20 000 mAh", en: "20,000 mAh power bank", ar: "بطارية خارجية 20000 مللي" },
    spec: { fr: "USB-A + USB-C · PD 18 W", en: "USB-A + USB-C · PD 18 W", ar: "USB-A + USB-C · PD 18W" },
    moq: 30,
    priceTnd: 45,
  },
  {
    id: "chargeur-65w",
    categorySlug: "telephonie",
    name: { fr: "Chargeur GaN 65 W", en: "65 W GaN charger", ar: "شاحن GaN 65 واط" },
    spec: { fr: "USB-C · prise UE", en: "USB-C · EU plug", ar: "USB-C · فيش أوروبي" },
    moq: 40,
    priceTnd: 32,
  },
  {
    id: "pc-portable-15",
    categorySlug: "informatique",
    name: { fr: "PC portable 15,6\"", en: "15.6\" laptop", ar: "حاسوب محمول 15.6 بوصة" },
    spec: { fr: "i5 · 16 Go · SSD 512 Go", en: "i5 · 16 GB · 512 GB SSD", ar: "i5 · 16 غ · SSD 512 غ" },
    moq: 5,
    priceTnd: 1850,
  },
  {
    id: "ecran-24",
    categorySlug: "informatique",
    name: { fr: "Écran 24\" Full HD", en: "24\" Full HD monitor", ar: "شاشة 24 بوصة Full HD" },
    spec: { fr: "HDMI + VGA · 75 Hz", en: "HDMI + VGA · 75 Hz", ar: "HDMI + VGA · 75 هرتز" },
    moq: 10,
    priceTnd: 320,
  },
  {
    id: "clavier-souris",
    categorySlug: "informatique",
    name: { fr: "Pack clavier + souris sans fil", en: "Wireless keyboard + mouse kit", ar: "طقم لوحة وفأرة لاسلكي" },
    spec: { fr: "2,4 GHz · pile fournie", en: "2.4 GHz · battery included", ar: "2.4 غيغاهرتز · بطارية" },
    moq: 20,
    priceTnd: 38,
  },
  {
    id: "ssd-512",
    categorySlug: "informatique",
    name: { fr: "SSD 512 Go", en: "512 GB SSD", ar: "SSD 512 غيغا" },
    spec: { fr: "SATA / NVMe · 2,5\"", en: "SATA / NVMe · 2.5\"", ar: "SATA / NVMe · 2.5 بوصة" },
    moq: 20,
    priceTnd: 95,
  },
  {
    id: "casque-bluetooth",
    categorySlug: "audio-tv",
    name: { fr: "Casque Bluetooth circum-aural", en: "Over-ear Bluetooth headphones", ar: "سماعة بلوتوث محيطية" },
    spec: { fr: "30 h d’autonomie · AUX", en: "30 h battery · AUX", ar: "30 ساعة · AUX" },
    moq: 20,
    priceTnd: 75,
  },
  {
    id: "enceinte-bt",
    categorySlug: "audio-tv",
    name: { fr: "Enceinte Bluetooth portable", en: "Portable Bluetooth speaker", ar: "مكبر بلوتوث محمول" },
    spec: { fr: "IPX5 · 12 h", en: "IPX5 · 12 h", ar: "IPX5 · 12 ساعة" },
    moq: 20,
    priceTnd: 55,
  },
  {
    id: "tv-43",
    categorySlug: "audio-tv",
    name: { fr: "TV LED 43\" Smart", en: "43\" Smart LED TV", ar: "تلفاز 43 بوصة ذكي" },
    spec: { fr: "Full HD · HDMI × 3 · Wi-Fi", en: "Full HD · 3× HDMI · Wi-Fi", ar: "Full HD · 3 HDMI · Wi-Fi" },
    moq: 4,
    priceTnd: 890,
  },
  {
    id: "barre-son",
    categorySlug: "audio-tv",
    name: { fr: "Barre de son 2.1", en: "2.1 soundbar", ar: "بار صوت 2.1" },
    spec: { fr: "Bluetooth · HDMI ARC", en: "Bluetooth · HDMI ARC", ar: "بلوتوث · HDMI ARC" },
    moq: 8,
    priceTnd: 210,
  },
  {
    id: "airfryer-5l",
    categorySlug: "electromenager",
    name: { fr: "Friteuse à air 5 L", en: "5 L air fryer", ar: "قلاية هواء 5 ل" },
    spec: { fr: "1500 W · 220 V", en: "1500 W · 220 V", ar: "1500 واط · 220 فولت" },
    moq: 10,
    priceTnd: 185,
  },
  {
    id: "aspirateur-balai",
    categorySlug: "electromenager",
    name: { fr: "Aspirateur balai sans fil", en: "Cordless stick vacuum", ar: "مكنسة عصا لاسلكية" },
    spec: { fr: "2-en-1 · batterie 25 min", en: "2-in-1 · 25 min battery", ar: "2 في 1 · 25 دقيقة" },
    moq: 8,
    priceTnd: 420,
  },
  {
    id: "robot-aspirateur",
    categorySlug: "electromenager",
    name: { fr: "Robot aspirateur", en: "Robot vacuum", ar: "مكنسة روبوت" },
    spec: { fr: "App Wi-Fi · station", en: "Wi-Fi app · dock", ar: "تطبيق Wi-Fi · محطة" },
    moq: 6,
    priceTnd: 650,
  },
  {
    id: "ventilateur-tour",
    categorySlug: "electromenager",
    name: { fr: "Ventilateur colonne", en: "Tower fan", ar: "مروحة عمودية" },
    spec: { fr: "Oscillation · télécommande", en: "Oscillation · remote", ar: "تأرجح · ريموت" },
    moq: 12,
    priceTnd: 95,
  },
  {
    id: "routeur-wifi6",
    categorySlug: "reseaux-securite",
    name: { fr: "Routeur Wi-Fi 6", en: "Wi-Fi 6 router", ar: "راوتر Wi-Fi 6" },
    spec: { fr: "AX1800 · 4 antennes", en: "AX1800 · 4 antennas", ar: "AX1800 · 4 هوائيات" },
    moq: 10,
    priceTnd: 145,
  },
  {
    id: "camera-ip",
    categorySlug: "reseaux-securite",
    name: { fr: "Caméra IP Wi-Fi", en: "Wi-Fi IP camera", ar: "كاميرا IP واي فاي" },
    spec: { fr: "1080p · vision nocturne", en: "1080p · night vision", ar: "1080p · رؤية ليلية" },
    moq: 20,
    priceTnd: 65,
  },
  {
    id: "onduleur-650",
    categorySlug: "reseaux-securite",
    name: { fr: "Onduleur 650 VA", en: "650 VA UPS", ar: "منظم جهد 650 VA" },
    spec: { fr: "Line-interactive · 2 prises", en: "Line-interactive · 2 outlets", ar: "خط تفاعلي · مقبسان" },
    moq: 10,
    priceTnd: 120,
  },
  {
    id: "webcam-1080",
    categorySlug: "reseaux-securite",
    name: { fr: "Webcam Full HD", en: "Full HD webcam", ar: "كاميرا ويب Full HD" },
    spec: { fr: "1080p · micro intégré · USB", en: "1080p · built-in mic · USB", ar: "1080p · ميكروفون · USB" },
    moq: 20,
    priceTnd: 42,
  },
  {
    id: "tablette-10",
    categorySlug: "tablettes-gaming",
    name: { fr: "Tablette 10\" 64 Go", en: "10\" 64 GB tablet", ar: "لوحية 10 بوصة 64 غ" },
    spec: { fr: "Wi-Fi · 4 Go RAM", en: "Wi-Fi · 4 GB RAM", ar: "واي فاي · 4 غ RAM" },
    moq: 10,
    priceTnd: 280,
  },
  {
    id: "manette-sans-fil",
    categorySlug: "tablettes-gaming",
    name: { fr: "Manette sans fil", en: "Wireless controller", ar: "ذراع لاسلكي" },
    spec: { fr: "2,4 GHz / BT · PC & consoles", en: "2.4 GHz / BT · PC & consoles", ar: "2.4 غيغاهرتز / BT" },
    moq: 20,
    priceTnd: 48,
  },
  {
    id: "ampoule-led-e27",
    categorySlug: "tablettes-gaming",
    name: { fr: "Ampoule LED E27 12 W", en: "12 W E27 LED bulb", ar: "لمبة LED E27 12 واط" },
    spec: { fr: "Blanc chaud · équ. 100 W", en: "Warm white · 100 W equiv.", ar: "أبيض دافئ · يعادل 100 واط" },
    moq: 50,
    priceTnd: 6,
  },
  {
    id: "disque-externe-1to",
    categorySlug: "tablettes-gaming",
    name: { fr: "Disque dur externe 1 To", en: "1 TB external HDD", ar: "قرص خارجي 1 تيرا" },
    spec: { fr: "USB 3.0 · 2,5\"", en: "USB 3.0 · 2.5\"", ar: "USB 3.0 · 2.5 بوصة" },
    moq: 15,
    priceTnd: 165,
  },
]

const SHOP_PRODUCT_DESCRIPTIONS: Record<string, ShopText> = {
  "smartphone-6-128": {
    fr: "Smartphone grand format avec écran 6,5 pouces et 128 Go de stockage. Double SIM, 4G et 6 Go de RAM pour le quotidien : appels, photos, navigation et applications.",
    en: "Large-format smartphone with a 6.5\" screen and 128 GB storage. Dual SIM, 4G and 6 GB RAM for everyday calls, photos, browsing and apps.",
    ar: "هاتف ذكي بشاشة 6.5 بوصة و128 غيغا تخزين. شريحتان، 4G و6 غيغا RAM للاستخدام اليومي: مكالمات، صور، تصفح وتطبيقات.",
  },
  "ecouteurs-tws": {
    fr: "Écouteurs True Wireless avec boîtier de charge compact. Légers, IPX4, ils tiennent bien en place pour le sport, les trajets ou le bureau.",
    en: "True Wireless earbuds with a compact charging case. Lightweight and IPX4-rated — secure fit for sport, commuting or desk work.",
    ar: "سماعات True Wireless مع علبة شحن صغيرة. خفيفة وIPX4، مثالية للرياضة والتنقل أو المكتب.",
  },
  "powerbank-20000": {
    fr: "Batterie externe 20 000 mAh pour recharger smartphone, tablette ou écouteurs plusieurs fois. Ports USB-A et USB-C avec charge rapide PD 18 W.",
    en: "20,000 mAh power bank to recharge phone, tablet or earbuds multiple times. USB-A and USB-C ports with 18 W PD fast charging.",
    ar: "بطارية خارجية 20000 مللي لشحن الهاتف واللوحية أو السماعات عدة مرات. منافذ USB-A وUSB-C مع شحن سريع PD 18 واط.",
  },
  "chargeur-65w": {
    fr: "Chargeur GaN 65 W compact pour laptop, tablette et téléphone. Prise européenne, un seul chargeur pour plusieurs appareils au quotidien.",
    en: "Compact 65 W GaN charger for laptop, tablet and phone. EU plug — one charger for several devices day to day.",
    ar: "شاحن GaN 65 واط صغير للحاسوب واللوحية والهاتف. فيش أوروبي — شاحن واحد لعدة أجهزة يومياً.",
  },
  "pc-portable-15": {
    fr: "PC portable 15,6 pouces avec processeur i5, 16 Go de RAM et SSD 512 Go. Adapté au bureau, la mobilité et les usages courants (bureautique, web, visio).",
    en: "15.6\" laptop with i5 CPU, 16 GB RAM and 512 GB SSD. Suited to office work, mobility and everyday tasks (office apps, web, video calls).",
    ar: "حاسوب محمول 15.6 بوصة بمعالج i5، 16 غيغا RAM وSSD 512 غيغا. مناسب للمكتب والتنقل والاستخدامات اليومية.",
  },
  "ecran-24": {
    fr: "Moniteur 24 pouces Full HD pour bureau ou gaming léger. Connectiques HDMI et VGA, fréquence 75 Hz pour une image fluide.",
    en: "24\" Full HD monitor for office or light gaming. HDMI and VGA inputs, 75 Hz refresh for smooth visuals.",
    ar: "شاشة 24 بوصة Full HD للمكتب أو الألعاب الخفيفة. HDMI وVGA، 75 هرتز لصورة سلسة.",
  },
  "clavier-souris": {
    fr: "Pack clavier et souris sans fil 2,4 GHz pour un bureau propre, sans câbles encombrants. Piles fournies, installation simple.",
    en: "2.4 GHz wireless keyboard and mouse kit for a tidy desk without cable clutter. Batteries included, easy setup.",
    ar: "طقم لوحة مفاتيح وفأرة لاسلكي 2.4 غيغاهرتز لمكتب مرتب دون كوابل. بطاريات مرفقة، تركيب بسيط.",
  },
  "ssd-512": {
    fr: "SSD 512 Go en format 2,5 pouces, compatible SATA ou NVMe selon modèle. Idéal pour accélérer un PC ou ajouter du stockage rapide.",
    en: "512 GB SSD in 2.5\" form, SATA or NVMe depending on model. Ideal to speed up a PC or add fast storage.",
    ar: "SSD 512 غيغا بصيغة 2.5 بوصة، SATA أو NVMe حسب الموديل. مثالي لتسريع الحاسوب أو إضافة تخزين سريع.",
  },
  "casque-bluetooth": {
    fr: "Casque circum-aural Bluetooth confortable pour musique et appels. Autonomie longue (environ 30 h) et entrée AUX en secours.",
    en: "Comfortable over-ear Bluetooth headphones for music and calls. Long battery life (~30 h) and AUX input as backup.",
    ar: "سماعة بلوتوث محيطية مريحة للموسيقى والمكالمات. أمد طويل (حوالي 30 ساعة) ومدخل AUX احتياطي.",
  },
  "enceinte-bt": {
    fr: "Enceinte Bluetooth portable avec protection IPX5. Bonne autonomie (environ 12 h) pour intérieur, terrasse ou sorties.",
    en: "Portable Bluetooth speaker with IPX5 protection. Around 12 h battery for indoor, terrace or outings.",
    ar: "مكبر بلوتوث محمول بحماية IPX5. أمد حوالي 12 ساعة للداخل أو الخارج.",
  },
  "tv-43": {
    fr: "Téléviseur LED 43 pouces Smart TV Full HD. Trois entrées HDMI, Wi-Fi intégré pour Netflix, YouTube et applications.",
    en: "43\" Smart LED TV, Full HD. Three HDMI inputs, built-in Wi-Fi for Netflix, YouTube and apps.",
    ar: "تلفاز LED ذكي 43 بوصة Full HD. ثلاث مداخل HDMI وواي فاي مدمج للتطبيقات.",
  },
  "barre-son": {
    fr: "Barre de son 2.1 pour améliorer le son de votre TV. Connexion Bluetooth ou HDMI ARC, caisson pour les basses.",
    en: "2.1 soundbar to improve your TV audio. Bluetooth or HDMI ARC connection, subwoofer for bass.",
    ar: "بار صوت 2.1 لتحسين صوت التلفاز. بلوتوث أو HDMI ARC مع مكبر للباس.",
  },
  "airfryer-5l": {
    fr: "Friteuse à air 5 litres, cuisson sans huile ou avec peu d'huile. 1500 W, 220 V — pratique pour familles et repas du quotidien.",
    en: "5 L air fryer, cook with little or no oil. 1500 W, 220 V — handy for families and daily meals.",
    ar: "قلاية هواء 5 لتر، طهي بزيت قليل أو بدون زيت. 1500 واط، 220 فولت — مناسبة للعائلات.",
  },
  "aspirateur-balai": {
    fr: "Aspirateur balai sans fil 2-en-1 : sols et surfaces. Batterie d'environ 25 minutes, léger et maniable pour l'entretien régulier.",
    en: "Cordless 2-in-1 stick vacuum for floors and surfaces. About 25 min battery, light and easy for regular cleaning.",
    ar: "مكنسة عصا لاسلكية 2 في 1 للأرضيات والأسطح. بطارية حوالي 25 دقيقة، خفيفة للتنظيف اليومي.",
  },
  "robot-aspirateur": {
    fr: "Robot aspirateur avec application Wi-Fi et station de charge. Nettoie les sols en autonomie, idéal pour maintenir la maison au quotidien.",
    en: "Robot vacuum with Wi-Fi app and charging dock. Cleans floors on its own — handy for daily home upkeep.",
    ar: "مكنسة روبوت مع تطبيق واي فاي ومحطة شحن. تنظف الأرضيات تلقائياً للصيانة اليومية.",
  },
  "ventilateur-tour": {
    fr: "Ventilateur colonne silencieux avec oscillation et télécommande. Format vertical adapté à la chambre, le salon ou le bureau.",
    en: "Quiet tower fan with oscillation and remote. Vertical design suited to bedroom, living room or office.",
    ar: "مروحة عمودية هادئة مع تأرجح وريموت. مناسبة للغرفة أو الصالون أو المكتب.",
  },
  "routeur-wifi6": {
    fr: "Routeur Wi-Fi 6 AX1800 avec quatre antennes. Couverture stable pour maison ou petit bureau, connexion multiple sans ralentissement.",
    en: "Wi-Fi 6 AX1800 router with four antennas. Stable coverage for home or small office, multiple devices without slowdown.",
    ar: "راوتر واي فاي 6 AX1800 بأربع هوائيات. تغطية مستقرة للمنزل أو المكتب الصغير.",
  },
  "camera-ip": {
    fr: "Caméra IP Wi-Fi Full HD 1080p avec vision nocturne. Surveillance à distance sur smartphone, pour maison ou petit commerce.",
    en: "Wi-Fi IP camera, 1080p Full HD with night vision. Remote viewing on phone — home or small business.",
    ar: "كاميرا IP واي فاي 1080p مع رؤية ليلية. مراقبة عن بُعد على الهاتف للمنزل أو المحل.",
  },
  "onduleur-650": {
    fr: "Onduleur 650 VA line-interactive pour protéger PC, écran et appareils sensibles. Deux prises, maintien le temps d'une coupure courte.",
    en: "650 VA line-interactive UPS to protect PC, monitor and sensitive devices. Two outlets, bridges short power cuts.",
    ar: "منظم جهد 650 VA لحماية الحاسوب والشاشة. مقبسان، يغطي انقطاعات قصيرة.",
  },
  "webcam-1080": {
    fr: "Webcam Full HD 1080p avec micro intégré, connexion USB. Image nette pour visioconférence, cours en ligne ou streaming léger.",
    en: "Full HD 1080p webcam with built-in mic, USB connection. Clear image for video calls, online classes or light streaming.",
    ar: "كاميرا ويب Full HD 1080p مع ميكروفون مدمج، USB. صورة واضحة للمكالمات المرئية أو الدروس.",
  },
  "tablette-10": {
    fr: "Tablette 10 pouces, 64 Go, Wi-Fi et 4 Go de RAM. Lecture, vidéos, navigation web et applications légers au quotidien.",
    en: "10\" tablet, 64 GB, Wi-Fi and 4 GB RAM. Reading, videos, web browsing and light apps day to day.",
    ar: "لوحية 10 بوصة، 64 غيغا، واي فاي و4 غيغا RAM. قراءة، فيديو وتصفح وتطبيقات خفيفة.",
  },
  "manette-sans-fil": {
    fr: "Manette sans fil compatible PC et consoles courantes. Connexion 2,4 GHz ou Bluetooth, boutons standards pour jeux et navigation.",
    en: "Wireless controller for PC and common consoles. 2.4 GHz or Bluetooth, standard layout for games and navigation.",
    ar: "ذراع لاسلكي للحاسوب والأجهزة الشائعة. 2.4 غيغاهرتز أو بلوتوث، أزرار قياسية للألعاب.",
  },
  "ampoule-led-e27": {
    fr: "Ampoule LED E27 12 W, lumière blanc chaud, équivalent à une ampoule 100 W. Faible consommation, longue durée de vie.",
    en: "E27 12 W LED bulb, warm white, equivalent to 100 W. Low consumption, long service life.",
    ar: "لمبة LED E27 12 واط، أبيض دافئ، يعادل 100 واط. استهلاك منخفض وعمر طويل.",
  },
  "disque-externe-1to": {
    fr: "Disque dur externe 1 To en format 2,5 pouces, USB 3.0. Sauvegardes, archives et transport de fichiers volumineux.",
    en: "1 TB external HDD, 2.5\" format, USB 3.0. Backups, archives and moving large files.",
    ar: "قرص خارجي 1 تيرا بصيغة 2.5 بوصة، USB 3.0. نسخ احتياطي وأرشفة ونقل ملفات كبيرة.",
  },
}

/** Specs techniques complètes (fiche produit) — les cartes utilisent le champ `spec` court. */
const SHOP_PRODUCT_TECH_SPECS: Record<string, ShopText> = {
  "smartphone-6-128": {
    fr: "Écran 6,5\" · 128 Go · 6 Go RAM · 4G LTE · Double SIM · Bluetooth 5.0 · Appareil photo 48 MP · 220 V charge",
    en: "6.5\" display · 128 GB · 6 GB RAM · 4G LTE · Dual SIM · Bluetooth 5.0 · 48 MP camera · 220 V charging",
    ar: "شاشة 6.5 بوصة · 128 غ · 6 غ RAM · 4G · شريحتان · بلوتوث 5.0 · كاميرا 48 م · شحن 220 ف",
  },
  "ecouteurs-tws": {
    fr: "Bluetooth 5.2 · True Wireless · Boîtier USB-C · IPX4 · Autonomie 6 h · 24 h avec boîtier · Micro intégré",
    en: "Bluetooth 5.2 · True Wireless · USB-C case · IPX4 · 6 h battery · 24 h with case · Built-in mic",
    ar: "بلوتوث 5.2 · True Wireless · علبة USB-C · IPX4 · 6 س · 24 س مع العلبة · ميكروفون",
  },
  "powerbank-20000": {
    fr: "20 000 mAh · USB-A + USB-C · PD 18 W · Charge rapide · Indicateur LED · Format compact",
    en: "20,000 mAh · USB-A + USB-C · 18 W PD · Fast charge · LED indicator · Compact",
    ar: "20000 مللي · USB-A + USB-C · PD 18 واط · شحن سريع · LED · حجم صغير",
  },
  "chargeur-65w": {
    fr: "GaN 65 W · USB-C · Charge rapide · Prise UE · 220 V · Compact · PC + téléphone",
    en: "GaN 65 W · USB-C · Fast charge · EU plug · 220 V · Compact · Laptop + phone",
    ar: "GaN 65 واط · USB-C · شحن سريع · فيش أوروبي · 220 ف · صغير · حاسوب + هاتف",
  },
  "pc-portable-15": {
    fr: "15,6\" · Intel Core i5 · 16 Go RAM · SSD 512 Go · Wi-Fi · Bluetooth · Webcam · Windows",
    en: "15.6\" · Intel Core i5 · 16 GB RAM · 512 GB SSD · Wi-Fi · Bluetooth · Webcam · Windows",
    ar: "15.6 بوصة · Core i5 · 16 غ RAM · SSD 512 غ · واي فاي · بلوتوث · كاميرا · Windows",
  },
  "ecran-24": {
    fr: "24\" · Full HD 1920×1080 · 75 Hz · HDMI · VGA · Dalle IPS · 220 V",
    en: "24\" · Full HD 1920×1080 · 75 Hz · HDMI · VGA · IPS panel · 220 V",
    ar: "24 بوصة · Full HD · 75 هرتز · HDMI · VGA · IPS · 220 ف",
  },
  "clavier-souris": {
    fr: "2,4 GHz sans fil · Clavier + souris · Piles incluses · Portée 10 m · Plug & play",
    en: "2.4 GHz wireless · Keyboard + mouse · Batteries included · 10 m range · Plug & play",
    ar: "2.4 غيغاهرتز لاسلكي · لوحة + فأرة · بطاريات · 10 م · plug and play",
  },
  "ssd-512": {
    fr: "512 Go · SATA / NVMe · 2,5\" · Lecture rapide · Faible consommation · Upgrade PC",
    en: "512 GB · SATA / NVMe · 2.5\" · Fast read · Low power · PC upgrade",
    ar: "512 غيغا · SATA / NVMe · 2.5 بوصة · قراءة سريعة · استهلاك منخفض",
  },
  "casque-bluetooth": {
    fr: "Bluetooth 5.0 · Circum-aural · Autonomie 30 h · AUX 3,5 mm · Micro intégré · Pliable",
    en: "Bluetooth 5.0 · Over-ear · 30 h battery · 3.5 mm AUX · Built-in mic · Foldable",
    ar: "بلوتوث 5.0 · محيطية · 30 ساعة · AUX 3.5 مم · ميكروفون · قابلة للطي",
  },
  "enceinte-bt": {
    fr: "Bluetooth 5.0 · IPX5 · Autonomie 12 h · USB charge · Basses renforcées · Portable",
    en: "Bluetooth 5.0 · IPX5 · 12 h battery · USB charge · Enhanced bass · Portable",
    ar: "بلوتوث 5.0 · IPX5 · 12 ساعة · شحن USB · باس محسّن · محمول",
  },
  "tv-43": {
    fr: "43\" · Full HD · Smart TV · Wi-Fi · HDMI × 3 · USB · Télécommande · 220 V",
    en: "43\" · Full HD · Smart TV · Wi-Fi · 3× HDMI · USB · Remote · 220 V",
    ar: "43 بوصة · Full HD · ذكي · واي فاي · 3 HDMI · USB · ريموت · 220 ف",
  },
  "barre-son": {
    fr: "2.1 canaux · Bluetooth · HDMI ARC · Caisson basses · Télécommande · 220 V",
    en: "2.1 channels · Bluetooth · HDMI ARC · Subwoofer · Remote · 220 V",
    ar: "2.1 · بلوتوث · HDMI ARC · مكبر باس · ريموت · 220 ف",
  },
  "airfryer-5l": {
    fr: "Capacité 5 L · 1500 W · 220 V · Cuisson sans huile · Minuterie · Panier amovible",
    en: "5 L capacity · 1500 W · 220 V · Oil-free cooking · Timer · Removable basket",
    ar: "5 لتر · 1500 واط · 220 ف · طهي بدون زيت · مؤقت · سلة قابلة للإزالة",
  },
  "aspirateur-balai": {
    fr: "Sans fil · 2-en-1 · Autonomie 25 min · Filtre HEPA · Léger · Station charge",
    en: "Cordless · 2-in-1 · 25 min runtime · HEPA filter · Lightweight · Charging base",
    ar: "لاسلكي · 2 في 1 · 25 دقيقة · فلتر HEPA · خفيف · قاعدة شحن",
  },
  "robot-aspirateur": {
    fr: "App Wi-Fi · Station auto · Capteurs anti-chute · Programmation · Sols durs · 220 V",
    en: "Wi-Fi app · Auto dock · Cliff sensors · Scheduling · Hard floors · 220 V",
    ar: "تطبيق واي فاي · محطة · حساسات · جدولة · أرضيات صلبة · 220 ف",
  },
  "ventilateur-tour": {
    fr: "Colonne · Oscillation · 3 vitesses · Télécommande · Silencieux · 220 V",
    en: "Tower · Oscillation · 3 speeds · Remote · Quiet · 220 V",
    ar: "عمودية · تأرجح · 3 سرعات · ريموت · هادئة · 220 ف",
  },
  "routeur-wifi6": {
    fr: "Wi-Fi 6 AX1800 · 4 antennes · Dual band · 4 ports LAN · WPA3 · 220 V",
    en: "Wi-Fi 6 AX1800 · 4 antennas · Dual band · 4 LAN ports · WPA3 · 220 V",
    ar: "واي فاي 6 AX1800 · 4 هوائيات · ثنائي النطاق · 4 LAN · WPA3 · 220 ف",
  },
  "camera-ip": {
    fr: "1080p Full HD · Vision nocturne · Wi-Fi · App mobile · Détection mouvement · Angle large",
    en: "1080p Full HD · Night vision · Wi-Fi · Mobile app · Motion detection · Wide angle",
    ar: "1080p · رؤية ليلية · واي فاي · تطبيق · حساس حركة · زاوية واسعة",
  },
  "onduleur-650": {
    fr: "650 VA · Line-interactive · 2 prises · Protection surcharge · Autonomie courte · 220 V",
    en: "650 VA · Line-interactive · 2 outlets · Surge protection · Short runtime · 220 V",
    ar: "650 VA · خط تفاعلي · 2 مقابس · حماية · أمد قصير · 220 ف",
  },
  "webcam-1080": {
    fr: "1080p 30 fps · Micro intégré · USB 2.0 · Fixation clip · Faible luminosité OK",
    en: "1080p 30 fps · Built-in mic · USB 2.0 · Clip mount · Low-light OK",
    ar: "1080p 30 fps · ميكروفون · USB 2.0 · مشبك · إضاءة ضعيفة",
  },
  "tablette-10": {
    fr: "10\" · 64 Go · 4 Go RAM · Wi-Fi · Android · Écran tactile · Batterie longue durée",
    en: "10\" · 64 GB · 4 GB RAM · Wi-Fi · Android · Touchscreen · Long battery",
    ar: "10 بوصة · 64 غ · 4 غ RAM · واي فاي · Android · شاشة لمس · بطارية طويلة",
  },
  "manette-sans-fil": {
    fr: "2,4 GHz / Bluetooth · PC & consoles · 2 sticks · Vibrations · USB charge · Autonomie 8 h",
    en: "2.4 GHz / Bluetooth · PC & consoles · Dual sticks · Vibration · USB charge · 8 h battery",
    ar: "2.4 غيغاهرتز / بلوتوث · حاسوب وأجهزة · عصيان · اهتزاز · شحن USB · 8 س",
  },
  "ampoule-led-e27": {
    fr: "12 W · E27 · Blanc chaud 2700 K · Équiv. 100 W · 806 lm · Durée 15 000 h",
    en: "12 W · E27 · Warm white 2700 K · 100 W equiv. · 806 lm · 15,000 h life",
    ar: "12 واط · E27 · أبيض دافئ 2700 K · يعادل 100 واط · 806 لumen · 15000 س",
  },
  "disque-externe-1to": {
    fr: "1 To · USB 3.0 · 2,5\" · 5400 rpm · Plug & play · Compatible PC & Mac",
    en: "1 TB · USB 3.0 · 2.5\" · 5400 rpm · Plug & play · PC & Mac",
    ar: "1 تيرا · USB 3.0 · 2.5 بوصة · 5400 rpm · plug and play · PC وMac",
  },
}

const COMMON_TECH_ROWS: ShopProductDetail[] = [
  {
    label: { fr: "Garantie", en: "Warranty", ar: "الضمان" },
    value: { fr: "12 mois", en: "12 months", ar: "12 شهراً" },
  },
  {
    label: { fr: "Norme", en: "Standard", ar: "المعيار" },
    value: { fr: "CE", en: "CE", ar: "CE" },
  },
]

function specItems(spec: ShopText, locale: ShopLocale) {
  return pickShopText(spec, locale)
    .split(/\s*·\s*/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function inferSpecLabel(part: string): ShopText {
  const p = part.toLowerCase()
  if (/\b(4g|5g|wifi|wi-fi|bluetooth|bt|2\.4\s*ghz|wpa\d)\b/.test(p))
    return { fr: "Connexion", en: "Connectivity", ar: "الاتصال" }
  if (/\bram\b/.test(p) || /\d+\s*(go|gb)\s*ram/.test(p))
    return { fr: "Mémoire", en: "Memory", ar: "الذاكرة" }
  if (/\bi[357]\b|ryzen|core\s*i|intel/.test(p))
    return { fr: "Processeur", en: "CPU", ar: "المعالج" }
  if (/ssd|nvme|sata|hdd|usb 3|5400/.test(p))
    return { fr: "Stockage", en: "Storage", ar: "التخزين" }
  if (/hdmi|vga|usb|arc|lan/.test(p))
    return { fr: "Ports", en: "Ports", ar: "المنافذ" }
  if (/ipx\d/.test(p))
    return { fr: "Protection", en: "Protection", ar: "الحماية" }
  if (/\d+\s*w\b|\d+\s*va|220\s*v/.test(p))
    return { fr: "Puissance", en: "Power", ar: "الطاقة" }
  if (/mah|\d+\s*to\b|\d+\s*tb/.test(p))
    return { fr: "Capacité", en: "Capacity", ar: "السعة" }
  if (/sim/.test(p))
    return { fr: "SIM", en: "SIM", ar: "SIM" }
  if (/full hd|1080|4k|led|hz|smart|pouce|"|×\d|ips|fps/.test(p))
    return { fr: "Écran", en: "Display", ar: "الشاشة" }
  if (/prise|plug|\beu\b|e27/.test(p))
    return { fr: "Prise", en: "Plug", ar: "الفيش" }
  if (/gan|pd\b|charge/.test(p))
    return { fr: "Charge", en: "Charge", ar: "الشحن" }
  if (/\d+\s*h\b|autonomie|battery|runtime/.test(p))
    return { fr: "Autonomie", en: "Runtime", ar: "الأمد" }
  if (/oscillation|remote|télécommande|app |vision|détection|programmation|vibration/.test(p))
    return { fr: "Fonctions", en: "Features", ar: "الوظائف" }
  if (/ce\b/.test(p))
    return { fr: "Norme", en: "Standard", ar: "المعيار" }
  if (/boîtier|chargeur|câble|micro|aux|antenne|caisson|filtre|station|panier/.test(p))
    return { fr: "Accessoire", en: "Accessory", ar: "ملحق" }
  if (/ax\d|dual band/.test(p))
    return { fr: "Wi-Fi", en: "Wi-Fi", ar: "واي فاي" }
  if (/line-interactive|line/.test(p))
    return { fr: "Type", en: "Type", ar: "النوع" }
  if (/true wireless|portable|compact|léger|silencieux|pliable/.test(p))
    return { fr: "Format", en: "Format", ar: "الشكل" }
  if (/android|windows/.test(p))
    return { fr: "Système", en: "OS", ar: "النظام" }
  if (/lm\b|2700|blanc/.test(p))
    return { fr: "Luminosité", en: "Light", ar: "الإضاءة" }
  return { fr: "Spec", en: "Spec", ar: "مواصفة" }
}

function buildTechnicalSpecs(spec: ShopText): ShopProductDetail[] {
  const fr = specItems(spec, "fr")
  const en = specItems(spec, "en")
  const ar = specItems(spec, "ar")
  const labelCounts = new Map<string, number>()

  const rows = fr.map((part, index) => {
    const base = inferSpecLabel(part)
    const key = base.fr
    const count = (labelCounts.get(key) ?? 0) + 1
    labelCounts.set(key, count)
    const label: ShopText =
      count > 1
        ? {
            fr: `${base.fr} ${count}`,
            en: `${base.en} ${count}`,
            ar: `${base.ar} ${count}`,
          }
        : base

    return {
      label,
      value: {
        fr: part,
        en: en[index] ?? part,
        ar: ar[index] ?? part,
      },
    }
  })

  return [...rows, ...COMMON_TECH_ROWS]
}

export const SHOP_PRODUCTS: ShopProduct[] = SHOP_PRODUCTS_RAW.map((product) => {
  const channel: ShopProductChannel = SHOP_WHOLESALE_IDS.has(product.id) ? "wholesale" : "retail"
  const images = [`/shop/products/${product.id}.jpg`]
  return {
    ...product,
    kind: SHOP_PRODUCT_KIND[product.id],
    channel,
    images,
    image: images[0],
    isActive: true,
    description: SHOP_PRODUCT_DESCRIPTIONS[product.id] ?? {
      fr: pickShopText(product.name, "fr"),
      en: pickShopText(product.name, "en"),
      ar: pickShopText(product.name, "ar"),
    },
    specs: buildTechnicalSpecs(SHOP_PRODUCT_TECH_SPECS[product.id] ?? product.spec),
  }
})

export const SHOP_KIND_OPTIONS: { value: ShopProductKind; label: string }[] = [
  { value: "smartphone", label: "Smartphone" },
  { value: "tablet", label: "Tablette" },
  { value: "earbuds", label: "Écouteurs" },
  { value: "headphones", label: "Casque" },
  { value: "portable-speaker", label: "Enceinte portable" },
  { value: "soundbar", label: "Barre de son" },
  { value: "tv", label: "Téléviseur" },
  { value: "power-bank", label: "Batterie externe" },
  { value: "wall-charger", label: "Chargeur" },
  { value: "laptop", label: "PC portable" },
  { value: "monitor", label: "Écran" },
  { value: "keyboard-mouse", label: "Clavier / souris" },
  { value: "ssd", label: "SSD" },
  { value: "external-hdd", label: "Disque externe" },
  { value: "air-fryer", label: "Friteuse à air" },
  { value: "stick-vacuum", label: "Aspirateur balai" },
  { value: "robot-vacuum", label: "Robot aspirateur" },
  { value: "tower-fan", label: "Ventilateur" },
  { value: "wifi-router", label: "Routeur" },
  { value: "ip-camera", label: "Caméra IP" },
  { value: "ups", label: "Onduleur" },
  { value: "webcam", label: "Webcam" },
  { value: "game-controller", label: "Manette" },
  { value: "led-bulb", label: "Ampoule LED" },
]

export const SHOP_ICON_OPTIONS: ShopCategoryIcon[] = [
  "phone",
  "computer",
  "audio",
  "appliance",
  "network",
  "power",
]

export function listRetailProducts() {
  return SHOP_PRODUCTS.filter((product) => product.channel === "retail")
}

export function listWholesaleProducts() {
  return SHOP_PRODUCTS.filter((product) => product.channel === "wholesale")
}

export function listShopProducts() {
  return SHOP_PRODUCTS
}

export function getShopProduct(id: string) {
  return SHOP_PRODUCTS.find((product) => product.id === id)
}

export function shopProductInternalPath(id: string) {
  return `/gros/produits/${id}`
}

/** Produits du même type réel (ex. écouteurs ↔ casque, SSD ↔ disque externe). */
export function similarShopProductsFrom(
  products: ShopProduct[],
  productId: string,
  limit = 4,
): ShopProduct[] {
  const product = products.find((item) => item.id === productId)
  if (!product) return []

  const kind = (product.kind || SHOP_PRODUCT_KIND[productId]) as ShopProductKind | undefined
  if (!kind) return []

  const neighborKinds = SHOP_SIMILAR_KINDS[kind] ?? []
  const allowedKinds = new Set<ShopProductKind>([kind, ...neighborKinds])

  const sameKind: ShopProduct[] = []
  const closeKind: ShopProduct[] = []

  for (const item of products) {
    if (item.id === productId || item.channel !== product.channel) continue
    const itemKind = (item.kind || SHOP_PRODUCT_KIND[item.id]) as ShopProductKind | undefined
    if (!itemKind || !allowedKinds.has(itemKind)) continue
    if (itemKind === kind) sameKind.push(item)
    else closeKind.push(item)
  }

  return [...sameKind, ...closeKind].slice(0, limit)
}

export function similarShopProducts(productId: string, limit = 4): ShopProduct[] {
  return similarShopProductsFrom(SHOP_PRODUCTS, productId, limit)
}

export function productsInCategoryFrom(
  products: ShopProduct[],
  slug: string,
  channel?: ShopProductChannel,
  categories: ShopCategory[] = [],
) {
  const slugs = categories.length ? expandCategorySlugs(categories, slug) : [slug]
  return products.filter(
    (product) =>
      slugs.includes(product.categorySlug) && (channel == null || product.channel === channel),
  )
}

export function productsInCategory(slug: string, channel?: ShopProductChannel) {
  return productsInCategoryFrom(SHOP_PRODUCTS, slug, channel)
}

export function featuredRetailProductsFrom(categories: ShopCategory[], products: ShopProduct[]) {
  const roots = categories.filter((category) => !category.parentSlug)
  const source = roots.length ? roots : categories
  return source
    .map((category) => {
      const slugs = expandCategorySlugs(categories, category.slug)
      return products.find(
        (product) => slugs.includes(product.categorySlug) && product.channel === "retail",
      )
    })
    .filter((product): product is ShopProduct => Boolean(product))
}

export function featuredRetailProducts() {
  return featuredRetailProductsFrom(SHOP_CATEGORIES, SHOP_PRODUCTS)
}

export function featuredShopProducts() {
  return featuredRetailProducts()
}

export function searchShopProducts(
  query: string,
  locale?: string | null,
  categorySlug?: string,
  channel?: ShopProductChannel,
) {
  return filterShopProducts({ query, categorySlug, channel }, locale)
}

export type ShopProductSort =
  | "featured"
  | "price-asc"
  | "price-desc"
  | "moq-asc"
  | "date-desc"
  | "date-asc"
  | "name-asc"
  | "name-desc"

const SHOP_PRODUCT_SORTS: ShopProductSort[] = [
  "featured",
  "price-asc",
  "price-desc",
  "moq-asc",
  "date-desc",
  "date-asc",
  "name-asc",
  "name-desc",
]

export type ShopProductFilter = {
  query?: string
  categorySlug?: string
  channel?: ShopProductChannel
  minPrice?: number
  maxPrice?: number
  maxMoq?: number
  kinds?: string[]
  specFilters?: Record<string, string[]>
  sort?: ShopProductSort
}

export function parseShopNumber(value?: string | null) {
  if (!value?.trim()) return undefined
  const n = Number(value.replace(",", "."))
  if (!Number.isFinite(n) || n < 0) return undefined
  return Math.round(n)
}

export function parseShopSort(value?: string | null): ShopProductSort {
  if (value && SHOP_PRODUCT_SORTS.includes(value as ShopProductSort)) return value as ShopProductSort
  return "featured"
}

function shopProductCreatedAtMs(product: ShopProduct, fallback = 0) {
  if (!product.createdAt) return fallback
  const ms = Date.parse(product.createdAt)
  return Number.isFinite(ms) ? ms : fallback
}

export function sortShopProducts(
  products: ShopProduct[],
  sort: ShopProductSort,
  locale?: string | null,
): ShopProduct[] {
  if (sort === "featured") {
    const hasOrderMeta = products.some((product) => product.sortOrder != null || product.createdAt != null)
    if (!hasOrderMeta) return products
    return [...products].sort((a, b) => {
      const orderDiff = (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
      if (orderDiff !== 0) return orderDiff
      return shopProductCreatedAtMs(a) - shopProductCreatedAtMs(b)
    })
  }

  const loc = normalizeShopLocale(locale)
  const sorted = [...products]

  if (sort === "price-asc") sorted.sort((a, b) => a.priceTnd - b.priceTnd)
  else if (sort === "price-desc") sorted.sort((a, b) => b.priceTnd - a.priceTnd)
  else if (sort === "moq-asc") sorted.sort((a, b) => a.moq - b.moq)
  else if (sort === "date-desc") {
    sorted.sort((a, b) => {
      const diff = shopProductCreatedAtMs(b) - shopProductCreatedAtMs(a)
      return diff !== 0 ? diff : b.id.localeCompare(a.id)
    })
  } else if (sort === "date-asc") {
    sorted.sort((a, b) => {
      const diff = shopProductCreatedAtMs(a) - shopProductCreatedAtMs(b)
      return diff !== 0 ? diff : a.id.localeCompare(b.id)
    })
  } else if (sort === "name-asc") {
    sorted.sort((a, b) => a.name[loc].localeCompare(b.name[loc], loc))
  } else if (sort === "name-desc") {
    sorted.sort((a, b) => b.name[loc].localeCompare(a.name[loc], loc))
  }

  return sorted
}

export function shopCatalogQuery(input: {
  q?: string
  categorie?: string
  min?: string | number
  max?: string | number
  moq?: string | number
  tri?: string
  kind?: string | string[]
  specFilters?: Record<string, string[]>
}) {
  const params = new URLSearchParams()
  const q = input.q?.trim()
  if (q) params.set("q", q)
  if (input.categorie) params.set("categorie", input.categorie)
  if (input.min !== undefined && input.min !== "") params.set("min", String(input.min))
  if (input.max !== undefined && input.max !== "") params.set("max", String(input.max))
  if (input.moq !== undefined && input.moq !== "") params.set("moq", String(input.moq))
  if (input.tri && input.tri !== "featured") params.set("tri", input.tri)
  const kinds = input.kind
    ? Array.isArray(input.kind)
      ? input.kind
      : [input.kind]
    : []
  for (const value of kinds) {
    if (value) params.append("kind", value)
  }
  if (input.specFilters) {
    for (const [key, values] of Object.entries(input.specFilters)) {
      for (const value of values) {
        if (value) params.append(`sf_${key}`, value)
      }
    }
  }
  const query = params.toString()
  return query ? `?${query}` : ""
}

export function shopPriceBounds(channel?: ShopProductChannel) {
  const pool = channel
    ? SHOP_PRODUCTS.filter((product) => product.channel === channel)
    : SHOP_PRODUCTS
  const prices = pool.map((product) => product.priceTnd)
  return { min: Math.min(...prices), max: Math.max(...prices) }
}

export function filterShopProducts(filters: ShopProductFilter = {}, locale?: string | null) {
  const loc = normalizeShopLocale(locale)
  const term = (filters.query || "").trim().toLowerCase()
  const products = SHOP_PRODUCTS.filter((product) => {
    if (filters.channel && product.channel !== filters.channel) return false
    if (filters.categorySlug && product.categorySlug !== filters.categorySlug) return false
    if (filters.minPrice != null && product.priceTnd < filters.minPrice) return false
    if (filters.maxPrice != null && product.priceTnd > filters.maxPrice) return false
    if (filters.maxMoq != null && product.moq > filters.maxMoq) return false
    if (filters.kinds?.length && (!product.kind || !filters.kinds.includes(product.kind))) return false
    if (filters.specFilters && Object.keys(filters.specFilters).length > 0) {
      if (!productMatchesSpecFilters(product, filters.specFilters, locale)) return false
    }
    if (!term) return true
    const category = getShopCategory(product.categorySlug)
    const haystack = [product.name[loc], product.description[loc], product.spec[loc], category?.name[loc] ?? ""]
      .join(" ")
      .toLowerCase()
    return haystack.includes(term)
  })

  const sorted = sortShopProducts(products, filters.sort ?? "featured", locale)
  return sorted
}

export function shopCategoryCounts(filters: Omit<ShopProductFilter, "categorySlug">, locale?: string | null) {
  const products = filterShopProducts({ ...filters, categorySlug: undefined }, locale)
  const counts = Object.fromEntries(SHOP_CATEGORIES.map((category) => [category.slug, 0])) as Record<string, number>
  for (const product of products) counts[product.categorySlug] += 1
  return counts
}

export function formatShopPrice(amount: number, locale?: string | null) {
  const loc = normalizeShopLocale(locale)
  const tag = loc === "ar" ? "ar-TN" : loc === "en" ? "en-TN" : "fr-TN"
  return new Intl.NumberFormat(tag, { maximumFractionDigits: 0 }).format(amount)
}

export function formatShopMoq(moq: number, locale?: string | null) {
  const loc = normalizeShopLocale(locale)
  if (loc === "ar") return `${moq} قطعة`
  if (loc === "en") return `${moq} pcs`
  return `${moq} pièces`
}

export function matchingShopItems(category: ShopCategory, query: string, locale?: string | null) {
  const term = query.trim().toLowerCase()
  const loc = normalizeShopLocale(locale)
  if (!term) return category.items.map((item) => item[loc])
  return category.items.filter((item) => item[loc].toLowerCase().includes(term)).map((item) => item[loc])
}

export function shopPriceBoundsFrom(products: ShopProduct[], channel?: ShopProductChannel) {
  const pool = channel ? products.filter((product) => product.channel === channel) : products
  if (!pool.length) return { min: 0, max: 0 }
  const prices = pool.map((product) => product.priceTnd)
  return { min: Math.min(...prices), max: Math.max(...prices) }
}

export function filterShopProductsFrom(
  products: ShopProduct[],
  categories: ShopCategory[],
  filters: ShopProductFilter = {},
  locale?: string | null,
) {
  const loc = normalizeShopLocale(locale)
  const term = (filters.query || "").trim().toLowerCase()
  const filtered = products.filter((product) => {
    if (filters.channel && product.channel !== filters.channel) return false
    if (filters.categorySlug) {
      const slugs = expandCategorySlugs(categories, filters.categorySlug)
      if (!slugs.includes(product.categorySlug)) return false
    }
    if (filters.minPrice != null && product.priceTnd < filters.minPrice) return false
    if (filters.maxPrice != null && product.priceTnd > filters.maxPrice) return false
    if (filters.maxMoq != null && product.moq > filters.maxMoq) return false
    if (filters.kinds?.length && (!product.kind || !filters.kinds.includes(product.kind))) return false
    if (
      filters.specFilters &&
      Object.keys(filters.specFilters).length > 0 &&
      !productMatchesSpecFilters(product, filters.specFilters, locale)
    ) {
      return false
    }
    if (!term) return true
    const category = categories.find((item) => item.slug === product.categorySlug)
    const haystack = [product.name[loc], product.description[loc], product.spec[loc], category?.name[loc] ?? ""]
      .join(" ")
      .toLowerCase()
    return haystack.includes(term)
  })

  return sortShopProducts(filtered, filters.sort ?? "featured", locale)
}

export function shopCategoryCountsFrom(
  products: ShopProduct[],
  categories: ShopCategory[],
  filters: Omit<ShopProductFilter, "categorySlug">,
  locale?: string | null,
) {
  const filtered = filterShopProductsFrom(products, categories, { ...filters, categorySlug: undefined }, locale)
  const counts = Object.fromEntries(categories.map((category) => [category.slug, 0])) as Record<string, number>
  for (const category of categories) {
    const slugs = expandCategorySlugs(categories, category.slug)
    counts[category.slug] = filtered.filter((product) => slugs.includes(product.categorySlug)).length
  }
  return counts
}
