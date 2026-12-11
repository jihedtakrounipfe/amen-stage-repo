import sanitizeHtml from "sanitize-html"
import { createMultilingualText, type MultilingualText } from "@/lib/i18n"

const options: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "strong", "em", "b", "i", "u", "s",
    "h1", "h2", "h3", "h4", "ul", "ol", "li", "blockquote",
    "a", "code", "pre", "span", "div", "table", "thead", "tbody", "tr", "th", "td", "hr",
    "img",
  ],
  allowedAttributes: {
    a: ["href", "title"],
    img: ["src", "alt"],
    td: ["colspan", "rowspan"],
    th: ["colspan", "rowspan"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: {
    a: ["http", "https", "mailto"],
    img: ["https"],
  },
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  exclusiveFilter(frame) {
    if (frame.tag !== "img") return false
    const src = frame.attribs.src?.toLowerCase() ?? ""
    return src.startsWith("data:") || src.includes(".svg") || src.includes("<")
  },
}

export function sanitizeArticleHtml(input: string): string {
  return sanitizeHtml(String(input ?? ""), options)
}

const SAFE_CSS_VALUE = [/^(?!.*(?:url|expression|image-set|image|element|paint)\s*\()[^<>{};\\]*$/i]
const ANNOUNCE_CSS_PROPERTIES = [
  "color", "background", "background-color", "opacity",
  "text-align", "text-transform", "text-decoration", "font-size", "font-weight", "font-style", "line-height", "letter-spacing",
  "margin", "margin-top", "margin-bottom", "margin-left", "margin-right",
  "padding", "padding-top", "padding-bottom", "padding-left", "padding-right",
  "width", "max-width", "min-width", "height", "max-height", "min-height",
  "border", "border-color", "border-width", "border-style", "border-radius",
  "display", "gap", "flex", "flex-direction", "flex-wrap", "justify-content", "align-items", "object-fit",
]

const announceOptions: sanitizeHtml.IOptions = {
  allowedStyles: {
    "*": Object.fromEntries(ANNOUNCE_CSS_PROPERTIES.map((property) => [property, SAFE_CSS_VALUE])),
  },
  allowedTags: [
    "div", "section", "aside", "header", "p", "span", "small", "strong", "em", "b", "i", "u", "s", "br", "hr",
    "h1", "h2", "h3", "h4", "ul", "ol", "li", "a", "img", "figure", "figcaption",
  ],
  allowedAttributes: {
    "*": ["class", "style", "dir", "title", "lang"],
    a: ["href", "target", "rel"],
    img: ["src", "alt", "width", "height", "loading"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesByTag: { img: ["http", "https"] },
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: attribs.target === "_blank" ? { ...attribs, rel: "noopener noreferrer" } : attribs,
    }),
  },
}

/** HTML des annonces boutique saisi par l'administration : mise en page conservée, scripts et gestionnaires retirés. */
export function sanitizeAnnounceMarkup(input: string): string {
  return sanitizeHtml(String(input ?? ""), announceOptions)
}

export function sanitizeArticleContent(content: string | MultilingualText): MultilingualText {
  if (typeof content === "string") return createMultilingualText(sanitizeArticleHtml(content))
  const french = sanitizeArticleHtml(content.fr || "")
  return {
    fr: french,
    en: sanitizeArticleHtml(content.en || content.fr || ""),
    ar: sanitizeArticleHtml(content.ar || content.fr || ""),
  }
}
