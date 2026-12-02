import { getFcrSiteUrl } from "@/lib/amen-host"

export const AMEN_CARS_NAME = "Amen Cars"

export const CARS_DOMAIN =
  process.env.CARS_DOMAIN || "cars.amenglobal.tn"

export const CARS_SITE_URL =
  process.env.NEXT_PUBLIC_CARS_URL || `https://${CARS_DOMAIN}`

/** URL publique Amen Cars (sous-domaine local en dev). */
export function getCarsSiteUrl() {
  const fromEnv = process.env.NEXT_PUBLIC_CARS_URL
  if (fromEnv) return fromEnv.replace(/\/$/, "")
  if (process.env.NODE_ENV !== "production") {
    return "http://cars.localhost:3000"
  }
  return `https://${CARS_DOMAIN}`
}

/** Site Amen Global Assistance / FCR — jamais sous le domaine Cars. */
export function getAmenPublicHomeUrl() {
  return getFcrSiteUrl()
}

export { isCarsPublicHost, toCarsPublicPath } from "@/lib/cars-host"
