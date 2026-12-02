/**
 * Remplace les descriptions véhicules neufs contenant des estimations de prix
 * par des textes strictement techniques (FR / EN / AR).
 *
 * Usage: npx tsx prisma/scripts/fix-neuf-descriptions-technical.ts
 */
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

type Multilingual = { fr: string; en: string; ar: string }

const VEHICLE_DESCRIPTIONS: Record<string, Multilingual> = {
  cmsj5i5yn0006cyffhcppwe7k: {
    fr: "Jetour T2 neuf — SUV aventure 2.0 TGDi 254 ch, DCT 7 rapports, 5 places. Toit panoramique, écran 15,6\", ADAS niveau 2, caméra 360°, audio SONY.",
    en: "Brand-new Jetour T2 — adventure SUV with 2.0 TGDi 254 hp, 7-speed DCT, 5 seats. Panoramic sunroof, 15.6\" screen, Level 2 ADAS, 360° camera, SONY audio.",
    ar: "جيتور T2 جديدة — سيارة SUV للمغامرة بمحرك 2.0 توربو 254 حصان، ناقل DCT 7 سرعات، 5 مقاعد. سقف بانورامي، شاشة 15.6 بوصة، مساعدة قيادة المستوى 2، كاميرا 360°، صوت SONY.",
  },
  cmsjl1o1c0006fp2t9v6x9wjg: {
    fr: "Jetour T2 Hybride neuf (PHEV / Shanhai T2) — 1.5T + électrique, batterie 26,7 kWh, autonomie EV ≈ 129 km. Toit panoramique, écran 15,6\", ADAS niveau 2, caméra 360°. Profil TRE / PHEV.",
    en: "Brand-new Jetour T2 Hybrid (PHEV / Shanhai T2) — 1.5T + electric, 26.7 kWh battery, ~129 km EV range. Panoramic roof, 15.6\" screen, Level 2 ADAS, 360° camera. TRE / PHEV eligible.",
    ar: "جيتور T2 هايبرد جديدة (PHEV) — محرك 1.5 توربو مع كهرباء، بطارية 26.7 كيلوواط ساعة، مدى كهربائي حوالي 129 كم. سقف بانورامي، شاشة 15.6 بوصة، مساعدة قيادة المستوى 2، كاميرا 360°. ملائم لبرامج TRE / PHEV.",
  },
  cmsjl5xbw0006ufjjae6vwltr: {
    fr: "BYD Leopard 7 neuf (PHEV) — SUV mid-size 4WD, autonomie EV ~210 km, 0–100 en ~4,5 s.",
    en: "Brand-new BYD Leopard 7 PHEV — mid-size 4WD SUV, ~210 km EV range, 0–100 in ~4.5 s.",
    ar: "BYD Leopard 7 جديدة PHEV — SUV متوسط الدفع الرباعي، مدى كهربائي حوالي 210 كم، 0–100 في ~4.5 ثانية.",
  },
  cmsjl5yz1000dufjjm48rwi5c: {
    fr: "BYD Song Plus neuf (DM-i) — SUV compact hybride rechargeable, consommation très faible. Version EV aussi disponible.",
    en: "Brand-new BYD Song Plus DM-i — compact PHEV SUV, very low consumption. EV trim also available.",
    ar: "BYD Song Plus جديدة DM-i — SUV هجين قابل للشحن مدمج، استهلاك منخفض. نسخة كهربائية متوفرة أيضاً.",
  },
  cmsjl61xg000rufjjlrg5qnaa: {
    fr: "Jetour Dashing neuf — crossover 1.5T DCT au design coupé, 5 places.",
    en: "Brand-new Jetour Dashing — coupe-style 1.5T DCT crossover, 5 seats.",
    ar: "جيتور Dashing جديدة — كروس أوفر 1.5 توربو DCT، 5 مقاعد، تصميم كوبيه.",
  },
  cmsjlbiai0006cdwzx53if2j1: {
    fr: "Jetour X70 Plus neuf — SUV 7 places 1.5T DCT, facelift 2024/2025.",
    en: "Brand-new Jetour X70 Plus — 7-seat 1.5T DCT SUV, 2024/2025 facelift.",
    ar: "جيتور X70 Plus جديدة — SUV 7 مقاعد 1.5 توربو DCT، تحديث 2024/2025.",
  },
}

const VERSION_DESCRIPTIONS: Record<string, string> = {
  // Jetour X70 Plus 1.5T DCT Comfort 7 places
  "cmsjlbhzm0004cdwzu2zrp7l9":
    "Version Comfort — finition familiale 7 places, climatisation automatique et équipements confort.",
}

async function main() {
  console.log("Correction des descriptions véhicules neufs (technique uniquement)...")

  for (const [id, description] of Object.entries(VEHICLE_DESCRIPTIONS)) {
    const vehicle = await prisma.vehicle.findUnique({
      where: { id },
      select: { brand: true, model: true },
    })
    if (!vehicle) {
      console.warn(`  ⚠ Véhicule introuvable: ${id}`)
      continue
    }

    await prisma.vehicle.update({
      where: { id },
      data: { description },
    })
    console.log(`  ✓ ${vehicle.brand} ${vehicle.model}`)
  }

  for (const [id, description] of Object.entries(VERSION_DESCRIPTIONS)) {
    const version = await prisma.vehicleVersion.findUnique({
      where: { id },
      select: { brand: true, model: true, version: true },
    })
    if (!version) {
      console.warn(`  ⚠ Version introuvable: ${id}`)
      continue
    }

    await prisma.vehicleVersion.update({
      where: { id },
      data: { description },
    })
    console.log(`  ✓ Version ${version.brand} ${version.model} — ${version.version}`)
  }

  console.log("Terminé.")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
