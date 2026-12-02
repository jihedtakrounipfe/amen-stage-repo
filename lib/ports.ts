// Liste des principaux ports internationaux pour le commerce maritime

export interface Port {
  code: string
  name: string
  country: string
  countryCode: string
}

export const ports: Port[] = [
  // Ports Émirats Arabes Unis / Dubai
  { code: "AEDXB", name: "Dubai (Jebel Ali)", country: "Émirats arabes unis", countryCode: "AE" },
  { code: "AEJEA", name: "Jebel Ali", country: "Émirats arabes unis", countryCode: "AE" },
  { code: "AEPRS", name: "Port Rashid", country: "Émirats arabes unis", countryCode: "AE" },
  { code: "AEKHL", name: "Khalifa Port", country: "Émirats arabes unis", countryCode: "AE" },
  
  // Ports France
  { code: "FRLEH", name: "Le Havre", country: "France", countryCode: "FR" },
  { code: "FRMRS", name: "Marseille", country: "France", countryCode: "FR" },
  { code: "FRFOS", name: "Fos-sur-Mer", country: "France", countryCode: "FR" },
  { code: "FRDKK", name: "Dunkirk", country: "France", countryCode: "FR" },
  { code: "FRBOD", name: "Bordeaux", country: "France", countryCode: "FR" },
  
  // Ports Tunisie
  { code: "TNTUN", name: "Tunis", country: "Tunisie", countryCode: "TN" },
  { code: "TNRAD", name: "Radès", country: "Tunisie", countryCode: "TN" },
  { code: "TNSFA", name: "Sfax", country: "Tunisie", countryCode: "TN" },
  { code: "TNBJA", name: "Bizerte", country: "Tunisie", countryCode: "TN" },
  
  // Ports Chine
  { code: "CNSHA", name: "Shanghai", country: "Chine", countryCode: "CN" },
  { code: "CNNGB", name: "Ningbo", country: "Chine", countryCode: "CN" },
  { code: "CNSZX", name: "Shenzhen", country: "Chine", countryCode: "CN" },
  { code: "CNQIN", name: "Qingdao", country: "Chine", countryCode: "CN" },
  { code: "CNTXG", name: "Tianjin", country: "Chine", countryCode: "CN" },
  
  // Ports Allemagne
  { code: "DEHAM", name: "Hamburg", country: "Allemagne", countryCode: "DE" },
  { code: "DEBRE", name: "Bremerhaven", country: "Allemagne", countryCode: "DE" },
  
  // Ports Belgique
  { code: "BEANR", name: "Anvers", country: "Belgique", countryCode: "BE" },
  { code: "BEZEE", name: "Zeebrugge", country: "Belgique", countryCode: "BE" },
  
  // Ports Pays-Bas
  { code: "NLRTM", name: "Rotterdam", country: "Pays-Bas", countryCode: "NL" },
  { code: "NLAMS", name: "Amsterdam", country: "Pays-Bas", countryCode: "NL" },
  
  // Ports Espagne
  { code: "ESBCN", name: "Barcelone", country: "Espagne", countryCode: "ES" },
  { code: "ESVLC", name: "Valence", country: "Espagne", countryCode: "ES" },
  { code: "ESALG", name: "Algésiras", country: "Espagne", countryCode: "ES" },
  
  // Ports Italie
  { code: "ITGOA", name: "Gênes", country: "Italie", countryCode: "IT" },
  { code: "ITLIV", name: "Livourne", country: "Italie", countryCode: "IT" },
  { code: "ITNAP", name: "Naples", country: "Italie", countryCode: "IT" },
  
  // Ports Royaume-Uni
  { code: "GBFEL", name: "Felixstowe", country: "Royaume-Uni", countryCode: "GB" },
  { code: "GBSOU", name: "Southampton", country: "Royaume-Uni", countryCode: "GB" },
  { code: "GBLGP", name: "London Gateway", country: "Royaume-Uni", countryCode: "GB" },
  
  // Ports États-Unis
  { code: "USLAX", name: "Los Angeles", country: "États-Unis", countryCode: "US" },
  { code: "USLGB", name: "Long Beach", country: "États-Unis", countryCode: "US" },
  { code: "USNYC", name: "New York", country: "États-Unis", countryCode: "US" },
  { code: "USSAV", name: "Savannah", country: "États-Unis", countryCode: "US" },
  
  // Ports Maroc
  { code: "MACAS", name: "Casablanca", country: "Maroc", countryCode: "MA" },
  { code: "MATNG", name: "Tanger", country: "Maroc", countryCode: "MA" },
  
  // Ports Algérie
  { code: "DZALG", name: "Alger", country: "Algérie", countryCode: "DZ" },
  { code: "DZORN", name: "Oran", country: "Algérie", countryCode: "DZ" },
  
  // Ports Turquie
  { code: "TRIST", name: "Istanbul", country: "Turquie", countryCode: "TR" },
  { code: "TRIZM", name: "Izmir", country: "Turquie", countryCode: "TR" },
  
  // Ports Égypte
  { code: "EGALY", name: "Alexandrie", country: "Égypte", countryCode: "EG" },
  { code: "EGPSD", name: "Port-Saïd", country: "Égypte", countryCode: "EG" },
  
  // Ports Sénégal
  { code: "SNDKR", name: "Dakar", country: "Sénégal", countryCode: "SN" },
  
  // Ports Côte d'Ivoire
  { code: "CIABJ", name: "Abidjan", country: "Côte d'Ivoire", countryCode: "CI" },
  
  // Ports Afrique du Sud
  { code: "ZADUR", name: "Durban", country: "Afrique du Sud", countryCode: "ZA" },
  { code: "ZACPT", name: "Le Cap", country: "Afrique du Sud", countryCode: "ZA" },
]

// Fonction pour obtenir les options de ports pour un Combobox
export function getPortOptions() {
  return ports.map((port) => ({
    value: port.code,
    label: `${port.name}, ${port.country}`,
    searchText: `${port.name} ${port.country} ${port.code}`,
  }))
}

// Fonction pour rechercher des ports par pays ou nom
export function searchPorts(query: string): Port[] {
  const lowerQuery = query.toLowerCase()
  return ports.filter(
    (port) =>
      port.name.toLowerCase().includes(lowerQuery) ||
      port.country.toLowerCase().includes(lowerQuery) ||
      port.code.toLowerCase().includes(lowerQuery)
  )
}

// Fonction pour obtenir un port par son code
export function getPortByCode(code: string): Port | undefined {
  return ports.find((port) => port.code === code)
}

// Fonction pour obtenir les ports d'un pays
export function getPortsByCountry(countryCode: string): Port[] {
  return ports.filter((port) => port.countryCode === countryCode)
}
