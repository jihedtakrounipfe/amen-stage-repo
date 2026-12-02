/** Images hero du portail — produits / métiers Tritonis, hors catalogues live. */
export type TritonisPortalHeroSlide = {
  src: string
  label: string
}

export function getTritonisPortalHeroSlides(): TritonisPortalHeroSlide[] {
  return [
    { src: "/tritonis/hero/auto.png", label: "Véhicules" },
    { src: "/tritonis/hero/tech.png", label: "Électronique" },
    { src: "/tritonis/hero/home.png", label: "Maison" },
    { src: "/tritonis/hero/export.png", label: "Export" },
  ]
}
