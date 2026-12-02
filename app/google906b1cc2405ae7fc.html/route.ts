import { NextResponse } from "next/server"

/** Fichier de validation Google Search Console (amenglobal.tn). */
export async function GET() {
  return new NextResponse("google-site-verification: google906b1cc2405ae7fc.html", {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  })
}
