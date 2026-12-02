// Labels et descriptions des Incoterms en français

export enum Incoterm {
  FOB = "FOB",
  CIF = "CIF",
  EXW = "EXW",
  DDP = "DDP",
  CFR = "CFR",
  FCA = "FCA",
  CIP = "CIP",
  DAP = "DAP",
  DPU = "DPU",
}

export const incotermLabels: Record<string, string> = {
  FOB: "FOB - Free On Board (Franco à bord)",
  CIF: "CIF - Cost, Insurance and Freight (Coût, assurance et fret)",
  EXW: "EXW - Ex Works (À l'usine)",
  DDP: "DDP - Delivered Duty Paid (Rendu droits acquittés)",
  CFR: "CFR - Cost and Freight (Coût et fret)",
  FCA: "FCA - Free Carrier (Franco transporteur)",
  CIP: "CIP - Carriage and Insurance Paid To (Port payé, assurance comprise jusqu'à)",
  DAP: "DAP - Delivered At Place (Rendu au lieu de destination)",
  DPU: "DPU - Delivered at Place Unloaded (Rendu au lieu de destination déchargé)",
}

export const incotermDescriptions: Record<string, string> = {
  FOB: "Le vendeur livre la marchandise à bord du navire désigné par l'acheteur au port de chargement. Les risques et coûts passent à l'acheteur une fois la marchandise chargée.",
  CIF: "Le vendeur paie les coûts et l'assurance jusqu'au port de destination. Les risques passent à l'acheteur une fois la marchandise chargée à bord du navire.",
  EXW: "Le vendeur met la marchandise à disposition à son établissement. L'acheteur supporte tous les coûts et risques à partir de ce point.",
  DDP: "Le vendeur supporte tous les coûts et risques jusqu'à la livraison au lieu de destination, y compris les droits de douane et taxes d'importation.",
  CFR: "Le vendeur paie les coûts jusqu'au port de destination. Les risques passent à l'acheteur une fois la marchandise chargée. L'assurance est à la charge de l'acheteur.",
  FCA: "Le vendeur livre la marchandise au transporteur désigné par l'acheteur. Les risques passent à l'acheteur à ce moment.",
  CIP: "Le vendeur paie les coûts de transport et l'assurance jusqu'au lieu de destination convenu. Les risques passent à l'acheteur une fois la marchandise remise au premier transporteur.",
  DAP: "Le vendeur livre la marchandise au lieu de destination convenu, prête au déchargement. Les droits de douane sont à la charge de l'acheteur.",
  DPU: "Le vendeur livre la marchandise au lieu de destination convenu, déchargée. Les droits de douane sont à la charge de l'acheteur.",
}

// Options pour les dropdowns
export function getIncotermOptions() {
  return Object.entries(incotermLabels).map(([value, label]) => ({
    value,
    label,
    description: incotermDescriptions[value],
  }))
}

// Fonction pour obtenir le label d'un Incoterm
export function getIncotermLabel(incoterm: string): string {
  return incotermLabels[incoterm] || incoterm
}

// Fonction pour obtenir la description d'un Incoterm
export function getIncotermDescription(incoterm: string): string {
  return incotermDescriptions[incoterm] || ""
}
