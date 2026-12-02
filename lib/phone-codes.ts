import { countries } from "./countries"

/** Indicatif téléphonique international par code pays ISO 3166-1 alpha-2. */
const DIAL_CODES: Record<string, string> = {
  AF: "+93", ZA: "+27", AL: "+355", DZ: "+213", DE: "+49", AD: "+376", AO: "+244",
  AI: "+1264", AQ: "+672", AG: "+1268", SA: "+966", AR: "+54", AM: "+374", AW: "+297",
  AU: "+61", AT: "+43", AZ: "+994", BS: "+1242", BH: "+973", BD: "+880", BB: "+1246",
  BE: "+32", BZ: "+501", BJ: "+229", BM: "+1441", BT: "+975", BY: "+375", BO: "+591",
  BA: "+387", BW: "+267", BR: "+55", BN: "+673", BG: "+359", BF: "+226", BI: "+257",
  KH: "+855", CM: "+237", CA: "+1", CV: "+238", CL: "+56", CN: "+86", CY: "+357",
  CO: "+57", KM: "+269", CG: "+242", CD: "+243", KP: "+850", KR: "+82", CR: "+506",
  CI: "+225", HR: "+385", CU: "+53", DK: "+45", DJ: "+253", DM: "+1767", EG: "+20",
  AE: "+971", EC: "+593", ER: "+291", ES: "+34", EE: "+372", SZ: "+268", US: "+1",
  ET: "+251", FJ: "+679", FI: "+358", FR: "+33", GA: "+241", GM: "+220", GE: "+995",
  GH: "+233", GI: "+350", GR: "+30", GD: "+1473", GL: "+299", GP: "+590", GU: "+1671",
  GT: "+502", GG: "+44", GN: "+224", GW: "+245", GQ: "+240", GY: "+592", GF: "+594",
  HT: "+509", HN: "+504", HK: "+852", HU: "+36", IN: "+91", ID: "+62", IQ: "+964",
  IR: "+98", IE: "+353", IS: "+354", IL: "+972", IT: "+39", JM: "+1876", JP: "+81",
  JE: "+44", JO: "+962", KZ: "+7", KE: "+254", KG: "+996", KI: "+686", KW: "+965",
  LA: "+856", LS: "+266", LV: "+371", LB: "+961", LR: "+231", LY: "+218", LI: "+423",
  LT: "+370", LU: "+352", MO: "+853", MK: "+389", MG: "+261", MY: "+60", MW: "+265",
  MV: "+960", ML: "+223", MT: "+356", MA: "+212", MQ: "+596", MU: "+230", MR: "+222",
  YT: "+262", MX: "+52", FM: "+691", MD: "+373", MC: "+377", MN: "+976", ME: "+382",
  MS: "+1664", MZ: "+258", MM: "+95", NA: "+264", NR: "+674", NP: "+977", NI: "+505",
  NE: "+227", NG: "+234", NU: "+683", NO: "+47", NC: "+687", NZ: "+64", OM: "+968",
  UG: "+256", UZ: "+998", PK: "+92", PW: "+680", PS: "+970", PA: "+507", PG: "+675",
  PY: "+595", NL: "+31", PE: "+51", PH: "+63", PL: "+48", PF: "+689", PR: "+1787",
  PT: "+351", QA: "+974", RE: "+262", RO: "+40", GB: "+44", RU: "+7", RW: "+250",
  EH: "+212", BL: "+590", SH: "+290", LC: "+1758", KN: "+1869", SM: "+378", MF: "+590",
  PM: "+508", VC: "+1784", SB: "+677", WS: "+685", AS: "+1684", ST: "+239", SN: "+221",
  RS: "+381", SC: "+248", SL: "+232", SG: "+65", SK: "+421", SI: "+386", SO: "+252",
  SD: "+249", SS: "+211", LK: "+94", SE: "+46", CH: "+41", SR: "+597", SJ: "+47",
  SY: "+963", TJ: "+992", TW: "+886", TZ: "+255", TD: "+235", CZ: "+420", TF: "+262",
  TH: "+66", TL: "+670", TG: "+228", TK: "+690", TO: "+676", TT: "+1868", TN: "+216",
  TM: "+993", TC: "+1649", TR: "+90", TV: "+688", UA: "+380", UY: "+598", VU: "+678",
  VA: "+39", VE: "+58", VN: "+84", VG: "+1284", VI: "+1340", WF: "+681", YE: "+967",
  ZM: "+260", ZW: "+263",
}

export type PhoneCodeOption = {
  code: string
  name: string
  dial: string
}

const PRIORITY = ["TN", "CA", "FR", "DZ", "MA", "LY", "AE", "SA", "QA", "KW", "BH", "OM", "EG", "US", "GB", "DE", "IT", "ES", "CN", "JP", "KR"]

export const phoneCodes: PhoneCodeOption[] = countries
  .filter((country) => DIAL_CODES[country.code] && country.code !== "IL")
  .map((country) => ({
    code: country.code,
    name: country.name,
    dial: DIAL_CODES[country.code],
  }))
  .sort((a, b) => {
    const ai = PRIORITY.indexOf(a.code)
    const bi = PRIORITY.indexOf(b.code)
    if (ai !== -1 || bi !== -1) {
      if (ai === -1) return 1
      if (bi === -1) return -1
      return ai - bi
    }
    return a.name.localeCompare(b.name, "fr")
  })

export function getDialCode(countryCode: string): string | undefined {
  return DIAL_CODES[countryCode]
}

/** Trouve le pays dont l'indicatif correspond le mieux (plus long match en premier). */
export function findCountryByDialInput(raw: string): PhoneCodeOption | undefined {
  const digits = raw.replace(/[^\d]/g, "")
  if (!digits) return undefined

  // Correspondance exacte (ex. 216 → Tunisie)
  let exact: PhoneCodeOption | undefined
  let exactLen = 0
  for (const entry of phoneCodes) {
    const dialDigits = entry.dial.replace("+", "")
    if (digits === dialDigits && dialDigits.length >= exactLen) {
      exact = entry
      exactLen = dialDigits.length
    }
  }
  if (exact) return exact

  // Un seul pays possible pour ce préfixe (ex. 216 encore incomplet → rien ;
  // 355 → Albanie si unique)
  const partial = phoneCodes.filter((entry) =>
    entry.dial.replace("+", "").startsWith(digits)
  )
  if (partial.length === 1) return partial[0]

  return undefined
}

/**
 * Pour un numéro international complet, prend le plus long indicatif
 * qui préfixe les chiffres (ex. +1264 → Anguilla, pas USA +1).
 */
export function findCountryByNumberPrefix(raw: string): PhoneCodeOption | undefined {
  const digits = raw.replace(/[^\d]/g, "")
  if (!digits) return undefined

  let best: PhoneCodeOption | undefined
  let bestLen = 0
  for (const entry of phoneCodes) {
    const dialDigits = entry.dial.replace("+", "")
    if (digits.startsWith(dialDigits) && dialDigits.length > bestLen) {
      best = entry
      bestLen = dialDigits.length
    }
  }
  return best
}

/** Si le numéro national commence par un indicatif, le détache. */
export function splitDialFromNumber(raw: string): {
  country?: PhoneCodeOption
  nationalNumber: string
} {
  const cleaned = raw.replace(/[^\d+]/g, "")
  const withPlus = cleaned.startsWith("+")
    ? cleaned
    : cleaned.length >= 8
      ? `+${cleaned}`
      : cleaned

  if (!withPlus.startsWith("+")) {
    return { nationalNumber: sanitizeDigitsOnly(raw) }
  }

  const match = findCountryByNumberPrefix(withPlus)
  if (!match) {
    return { nationalNumber: sanitizeDigitsOnly(raw) }
  }

  const dialDigits = match.dial.replace("+", "")
  const allDigits = withPlus.replace(/\D/g, "")
  const national = allDigits.slice(dialDigits.length)
  return {
    country: match,
    nationalNumber: sanitizeDigitsOnly(national),
  }
}

function sanitizeDigitsOnly(value: string) {
  return value.replace(/[^\d\s]/g, "").replace(/\s{2,}/g, " ").trim()
}
