export function GET() {
  const body = {
    name: "Amen Terrain",
    short_name: "Amen",
    description: "Vente, tournée et caisse des vendeurs ambulants",
    start_url: "/jour",
    scope: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#7c3aed",
    lang: "fr",
    orientation: "portrait",
    icons: [
      { src: "/terrain-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/terrain-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/terrain-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/terrain-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
    shortcuts: [
      { name: "Nouvelle vente", url: "/terrain", icons: [{ src: "/terrain-icon-192.png", sizes: "192x192" }] },
      { name: "Ma journée", url: "/jour", icons: [{ src: "/terrain-icon-192.png", sizes: "192x192" }] },
    ],
  }
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/manifest+json" },
  })
}
