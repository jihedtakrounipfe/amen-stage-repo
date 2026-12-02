/** Banques tunisiennes proposées à la saisie (saisie libre permise). */
export const TUNISIAN_BANKS = [
  "Amen Bank",
  "ATB — Arab Tunisian Bank",
  "Attijari Bank",
  "BH Bank",
  "BIAT",
  "BNA — Banque Nationale Agricole",
  "BT — Banque de Tunisie",
  "BTE — Banque de Tunisie et des Émirats",
  "BTK — Banque Tuniso-Koweïtienne",
  "BTL — Banque Tuniso-Libyenne",
  "Al Baraka Bank",
  "ABC Bank",
  "Citibank",
  "La Poste tunisienne (CCP)",
  "QNB Tunisia",
  "STB — Société Tunisienne de Banque",
  "TSB — Tunisian Saudi Bank",
  "UBCI",
  "UIB",
  "Wifak International Bank",
  "Zitouna Bank",
] as const

/** RIB lisible : banque (2) · agence (3) · compte (13) · clé (2). */
export function formatRib(rib: string | null | undefined) {
  const digits = (rib || "").replace(/\D/g, "")
  if (digits.length !== 20) return rib || ""
  return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 18)} ${digits.slice(18)}`
}
