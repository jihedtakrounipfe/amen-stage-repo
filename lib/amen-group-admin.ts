export type AmenPortalId = "fcr" | "shop" | "cars"

export type AmenPortalAccess = Record<AmenPortalId, boolean>

export const AMEN_GROUP_PORTALS: Array<{
  id: AmenPortalId
  href: string
  label: string
  sublabel: string
  domain: string
  accent: string
}> = [
  {
    id: "fcr",
    href: "/admin/amen",
    label: "FCR",
    sublabel: "Sourcing & suivi automobile",
    domain: "fcr.amenglobal.tn",
    accent: "#4C3FE0",
  },
  {
    id: "shop",
    href: "/admin/gros",
    label: "Amen Shop",
    sublabel: "Gros, détail & sourcing",
    domain: "shop.amenglobal.tn",
    accent: "#fd5300",
  },
  {
    id: "cars",
    href: "/admin/cars",
    label: "Amen Cars",
    sublabel: "Occasion & showroom",
    domain: "cars.amenglobal.tn",
    accent: "#E31B23",
  },
]

export function getAmenPortalAccess(permissionKeys: string[]): AmenPortalAccess {
  const hasFcr = permissionKeys.some(
    (key) =>
      key.startsWith("amen:") &&
      !key.startsWith("amen:vehicles") &&
      !key.startsWith("amen:gros"),
  )
  const hasCars = permissionKeys.some((key) => key.startsWith("amen:vehicles"))
  const hasShop = permissionKeys.some((key) => key.startsWith("amen:gros"))

  return { fcr: hasFcr, shop: hasShop, cars: hasCars }
}

export function hasAnyAmenPortalAccess(access: AmenPortalAccess): boolean {
  return access.fcr || access.shop || access.cars
}
