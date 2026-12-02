import { DocumentType } from "@prisma/client"

interface DocumentThumbnailOptions {
  type: DocumentType
  mimeType?: string | null
  size?: "small" | "medium" | "large"
}

/**
 * Génère une URL de placeholder/miniature pour un document
 * Basé sur le type de document et le type MIME
 */
export function generateThumbnailUrl(options: DocumentThumbnailOptions): string {
  const { type, mimeType, size = "medium" } = options

  // Si c'est une image, on peut utiliser l'URL originale avec des paramètres de redimensionnement
  if (mimeType?.startsWith("image/")) {
    // Pour Vercel Blob, on peut ajouter des paramètres de transformation si supporté
    // Sinon, retourner l'URL originale
    return "" // Sera remplacé par l'URL réelle dans le composant
  }

  // Générer un placeholder SVG basé sur le type de document
  const svg = generatePlaceholderSVG(type, size)
  
  // Convertir SVG en data URL
  const svgDataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`
  
  return svgDataUrl
}

/**
 * Génère un SVG placeholder pour un type de document
 */
function generatePlaceholderSVG(type: DocumentType, size: "small" | "medium" | "large"): string {
  const dimensions = {
    small: { width: 80, height: 80, iconSize: 32 },
    medium: { width: 160, height: 160, iconSize: 64 },
    large: { width: 240, height: 240, iconSize: 96 },
  }[size]

  const colors = getDocumentTypeColors(type)
  const icon = getDocumentTypeIcon(type)

  return `
<svg width="${dimensions.width}" height="${dimensions.height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="grad-${type}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:${colors.primary};stop-opacity:1" />
      <stop offset="100%" style="stop-color:${colors.secondary};stop-opacity:1" />
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#grad-${type})" rx="8"/>
  <g transform="translate(${dimensions.width / 2}, ${dimensions.height / 2})">
    ${icon}
  </g>
</svg>
  `.trim()
}

/**
 * Retourne les couleurs associées à un type de document
 */
function getDocumentTypeColors(type: DocumentType): { primary: string; secondary: string } {
  const colorMap: Record<DocumentType, { primary: string; secondary: string }> = {
    PASSPORT: { primary: "#3B82F6", secondary: "#1E40AF" },
    CIN: { primary: "#10B981", secondary: "#047857" },
    CG: { primary: "#F59E0B", secondary: "#D97706" },
    BL: { primary: "#8B5CF6", secondary: "#6D28D9" },
    OTHER: { primary: "#6B7280", secondary: "#4B5563" },
    CERTIFICAT_ORIGINE: { primary: "#EC4899", secondary: "#BE185D" },
    CERTIFICAT_CONFORMITE: { primary: "#14B8A6", secondary: "#0D9488" },
    FACTURE_COMMERCIALE: { primary: "#EF4444", secondary: "#DC2626" },
    LISTE_COLISAGE: { primary: "#06B6D4", secondary: "#0891B2" },
    CERTIFICAT_DOUANE: { primary: "#F97316", secondary: "#EA580C" },
    AWB: { primary: "#6366F1", secondary: "#4F46E5" },
    CMR: { primary: "#84CC16", secondary: "#65A30D" },
  }

  return colorMap[type] || colorMap.OTHER
}

/**
 * Retourne l'icône SVG pour un type de document
 */
function getDocumentTypeIcon(type: DocumentType): string {
  const iconMap: Record<DocumentType, string> = {
    PASSPORT: `
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="white" opacity="0.9"/>
    `,
    CIN: `
      <rect x="6" y="4" width="12" height="16" rx="2" fill="white" opacity="0.9"/>
      <rect x="8" y="8" width="8" height="1" fill="currentColor" opacity="0.6"/>
      <rect x="8" y="11" width="6" height="1" fill="currentColor" opacity="0.6"/>
      <rect x="8" y="14" width="8" height="1" fill="currentColor" opacity="0.6"/>
    `,
    CG: `
      <rect x="4" y="6" width="16" height="12" rx="1" fill="white" opacity="0.9"/>
      <path d="M8 10h8M8 13h6M8 16h8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>
    `,
    BL: `
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="white" opacity="0.9"/>
      <polyline points="14 2 14 8 20 8" stroke="currentColor" stroke-width="2" fill="none" opacity="0.6"/>
      <line x1="8" y1="13" x2="16" y2="13" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
      <line x1="8" y1="17" x2="16" y2="17" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
    `,
    OTHER: `
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="white" opacity="0.9"/>
      <polyline points="14 2 14 8 20 8" stroke="currentColor" stroke-width="2" fill="none" opacity="0.6"/>
    `,
    CERTIFICAT_ORIGINE: `
      <circle cx="12" cy="12" r="10" fill="white" opacity="0.9"/>
      <path d="M12 6v6l4 2" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.6"/>
    `,
    CERTIFICAT_CONFORMITE: `
      <path d="M9 12l2 2 4-4" stroke="white" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>
      <path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z" fill="white" opacity="0.9"/>
    `,
    FACTURE_COMMERCIALE: `
      <rect x="5" y="4" width="14" height="16" rx="2" fill="white" opacity="0.9"/>
      <line x1="8" y1="9" x2="16" y2="9" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
      <line x1="8" y1="12" x2="16" y2="12" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
      <line x1="8" y1="15" x2="12" y2="15" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
    `,
    LISTE_COLISAGE: `
      <rect x="4" y="5" width="16" height="14" rx="1" fill="white" opacity="0.9"/>
      <line x1="7" y1="9" x2="17" y2="9" stroke="currentColor" stroke-width="1" opacity="0.6"/>
      <line x1="7" y1="12" x2="17" y2="12" stroke="currentColor" stroke-width="1" opacity="0.6"/>
      <line x1="7" y1="15" x2="17" y2="15" stroke="currentColor" stroke-width="1" opacity="0.6"/>
    `,
    CERTIFICAT_DOUANE: `
      <path d="M12 2L2 7l10 5 10-5-10-5z" fill="white" opacity="0.9"/>
      <path d="M2 17l10 5 10-5M2 12l10 5 10-5" stroke="currentColor" stroke-width="1.5" fill="none" opacity="0.6"/>
    `,
    AWB: `
      <rect x="6" y="4" width="12" height="16" rx="2" fill="white" opacity="0.9"/>
      <path d="M9 8h6M9 12h6M9 16h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>
    `,
    CMR: `
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="white" opacity="0.9"/>
      <polyline points="14 2 14 8 20 8" stroke="currentColor" stroke-width="2" fill="none" opacity="0.6"/>
      <line x1="8" y1="13" x2="16" y2="13" stroke="currentColor" stroke-width="1.5" opacity="0.6"/>
    `,
  }

  return iconMap[type] || iconMap.OTHER
}

/**
 * Retourne l'URL de miniature pour un document
 * Si thumbnailUrl existe, l'utilise, sinon génère un placeholder
 */
export function getDocumentThumbnail(
  document: {
    thumbnailUrl?: string | null
    type: DocumentType
    mimeType?: string | null
    url?: string
  },
  size: "small" | "medium" | "large" = "medium"
): string {
  // Si une miniature existe, l'utiliser
  if (document.thumbnailUrl) {
    return document.thumbnailUrl
  }

  // Si c'est une image, utiliser l'URL originale
  if (document.mimeType?.startsWith("image/") && document.url) {
    return document.url
  }

  // Sinon, générer un placeholder
  return generateThumbnailUrl({
    type: document.type,
    mimeType: document.mimeType,
    size,
  })
}



