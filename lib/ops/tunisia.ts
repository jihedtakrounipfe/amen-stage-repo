/**
 * Découpage administratif de la Tunisie : 24 gouvernorats et leurs délégations.
 * Sert aux filtres du terrain (gouvernorat → délégation → secteur de l'entreprise)
 * et aux suggestions à la saisie. La délégation reste un texte libre (orthographes locales).
 */
export const TUNISIA: Record<string, string[]> = {
  Tunis: [
    "Bab El Bhar", "Bab Souika", "Carthage", "Cité El Khadra", "Djebel Djelloud", "El Kabaria", "El Menzah", "El Omrane",
    "El Omrane Supérieur", "El Ouardia", "Ettahrir", "Ezzouhour", "Hraïria", "La Goulette", "La Marsa", "La Médina",
    "Le Bardo", "Le Kram", "Séjoumi", "Sidi El Béchir", "Sidi Hassine",
  ],
  Ariana: ["Ariana Ville", "Ettadhamen", "Kalâat el-Andalous", "La Soukra", "Mnihla", "Raoued", "Sidi Thabet"],
  "Ben Arous": [
    "Ben Arous", "Bou Mhel el-Bassatine", "El Mourouj", "Ezzahra", "Fouchana", "Hammam Chott", "Hammam Lif", "Médina Jedida",
    "Mégrine", "Mohamedia", "Mornag", "Radès",
  ],
  Manouba: ["Borj El Amri", "Djedeida", "Douar Hicher", "El Battan", "Den Den", "Manouba", "Mornaguia", "Oued Ellil", "Tebourba"],
  Nabeul: [
    "Béni Khalled", "Béni Khiar", "Bou Argoub", "Dar Chaâbane El Fehri", "El Haouaria", "El Mida", "Grombalia", "Hammam Ghezèze",
    "Hammamet", "Kélibia", "Korba", "Menzel Bouzelfa", "Menzel Temime", "Nabeul", "Soliman", "Takelsa",
  ],
  Zaghouan: ["Bir Mcherga", "El Fahs", "Ez-Zeriba", "Nadhour", "Saouaf", "Zaghouan"],
  Bizerte: [
    "Bizerte Nord", "Bizerte Sud", "El Alia", "Ghar El Melh", "Ghezala", "Joumine", "Mateur", "Menzel Bourguiba", "Menzel Jemil",
    "Ras Jebel", "Sejnane", "Tinja", "Utique", "Zarzouna",
  ],
  Béja: ["Amdoun", "Béja Nord", "Béja Sud", "Goubellat", "Medjez El Bab", "Nefza", "Teboursouk", "Testour", "Tibar"],
  Jendouba: ["Aïn Draham", "Balta-Bou Aouane", "Bou Salem", "Fernana", "Ghardimaou", "Jendouba", "Jendouba Nord", "Oued Meliz", "Tabarka"],
  "Le Kef": [
    "Dahmani", "Djerissa", "El Ksour", "Es-Sers", "Kalâat Khasba", "Kalâat Senan", "Kef Est", "Kef Ouest", "Nebeur",
    "Sakiet Sidi Youssef", "Tajerouine",
  ],
  Siliana: ["Bargou", "Bou Arada", "Bourouis", "El Aroussa", "El Krib", "Er-Rouhia", "Gaâfour", "Kesra", "Makthar", "Siliana Nord", "Siliana Sud"],
  Sousse: [
    "Akouda", "Bouficha", "Enfidha", "Hammam Sousse", "Hergla", "Kalâa Kebira", "Kalâa Seghira", "Kondar", "M'saken",
    "Sidi Bou Ali", "Sidi El Hani", "Sousse Jawhara", "Sousse Médina", "Sousse Riadh", "Sousse Sidi Abdelhamid", "Zaouia-Ksiba-Thrayet",
  ],
  Monastir: [
    "Bekalta", "Bembla", "Beni Hassen", "Jammel", "Ksar Hellal", "Ksibet el-Médiouni", "Moknine", "Monastir", "Ouerdanine",
    "Sahline", "Sayada-Lamta-Bou Hajar", "Teboulba", "Zéramdine",
  ],
  Mahdia: ["Bou Merdes", "Chebba", "Chorbane", "El Jem", "Hebira", "Ksour Essef", "Mahdia", "Melloulèche", "Ouled Chamekh", "Sidi Alouane", "Souassi"],
  Sfax: [
    "Agareb", "Bir Ali Ben Khélifa", "Djebeniana", "El Amra", "El Hencha", "Ghraïba", "Kerkennah", "Mahrès", "Menzel Chaker",
    "Sakiet Eddaïer", "Sakiet Ezzit", "Sfax Ouest", "Sfax Sud", "Sfax Ville", "Skhira", "Tina",
  ],
  Kairouan: [
    "Aïn Djeloula", "Bouhajla", "Chebika", "Chrarda", "El Alâa", "Haffouz", "Hajeb El Ayoun", "Kairouan Nord", "Kairouan Sud",
    "Menzel Mehiri", "Nasrallah", "Oueslatia", "Sbikha",
  ],
  Kasserine: [
    "Djedeliane", "El Ayoun", "Ezzouhour", "Fériana", "Foussana", "Hassi El Ferid", "Hidra", "Kasserine Nord", "Kasserine Sud",
    "Majel Bel Abbès", "Sbeïtla", "Sbiba", "Thala",
  ],
  "Sidi Bouzid": [
    "Bir El Hafey", "Cebbala Ouled Asker", "Jilma", "Meknassy", "Menzel Bouzaiane", "Mezzouna", "Ouled Haffouz", "Regueb",
    "Sidi Ali Ben Aoun", "Sidi Bouzid Est", "Sidi Bouzid Ouest", "Souk Jedid",
  ],
  Gabès: ["El Hamma", "Gabès Médina", "Gabès Ouest", "Gabès Sud", "Ghannouch", "Mareth", "Matmata", "Menzel El Habib", "Métouia", "Nouvelle Matmata"],
  Médenine: ["Ajim", "Ben Gardane", "Beni Khedache", "Houmt Souk", "Médenine Nord", "Médenine Sud", "Midoun", "Sidi Makhlouf", "Zarzis"],
  Tataouine: ["Bir Lahmar", "Dhehiba", "Ghomrassen", "Remada", "Smâr", "Tataouine Nord", "Tataouine Sud"],
  Gafsa: ["Belkhir", "El Guettar", "El Ksar", "Gafsa Nord", "Gafsa Sud", "Mdhilla", "Métlaoui", "Oum El Araies", "Redeyef", "Sened", "Sidi Aïch"],
  Tozeur: ["Degache", "Hazoua", "Nefta", "Tameghza", "Tozeur"],
  Kébili: ["Douz Nord", "Douz Sud", "Faouar", "Kébili Nord", "Kébili Sud", "Rjim Maatoug", "Souk Lahad"],
}

export const GOVERNORATES = Object.keys(TUNISIA).sort((a, b) => a.localeCompare(b, "fr"))

/** Texte comparable : sans accents, sans casse, espaces et tirets normalisés. */
export function fold(value: string | null | undefined) {
  return (value || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[-'’]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/** Retrouve le gouvernorat officiel à partir d'une saisie (« sfax », « Beja », « kef »). */
export function matchGovernorate(value: string | null | undefined) {
  const wanted = fold(value)
  if (!wanted) return null
  return GOVERNORATES.find((name) => fold(name) === wanted || fold(name).replace(/^le /, "") === wanted) ?? null
}

/** Nom et prénom en un seul texte (les anciennes fiches avaient deux champs). */
export function personName(row?: { firstName?: string | null; lastName?: string | null } | null) {
  return [row?.firstName, row?.lastName].filter(Boolean).join(" ").trim()
}

/** Délégations connues d'un gouvernorat, plus celles déjà saisies dans l'app. */
export function delegationsOf(governorate: string | null | undefined, extra: Array<string | null | undefined> = []) {
  const official = governorate ? TUNISIA[governorate] ?? [] : []
  const seen = new Map<string, string>()
  for (const name of [...official, ...extra]) {
    if (name && !seen.has(fold(name))) seen.set(fold(name), name)
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "fr"))
}

/** Pour qui on cherche un client : nom, surnom, gérant, matricule fiscal, CIN, RNE, téléphone… */
export type SearchableParty = {
  name: string
  nickname?: string | null
  firstName?: string | null
  lastName?: string | null
  taxId?: string | null
  cin?: string | null
  rne?: string | null
  phone?: string | null
  city?: string | null
  address?: string | null
  delegation?: string | null
}

/** Tous les mots de la recherche doivent se retrouver quelque part dans la fiche. */
export function partyMatches(party: SearchableParty, query: string) {
  const words = fold(query).split(" ").filter(Boolean)
  if (!words.length) return true
  const digits = (value: string | null | undefined) => (value || "").replace(/\D/g, "")
  const haystack = fold(
    [party.name, party.nickname, party.firstName, party.lastName, party.taxId, party.cin, party.rne, party.city, party.address, party.delegation, party.phone]
      .filter(Boolean)
      .join(" "),
  )
  const numbers = [party.phone, party.cin, party.taxId].map(digits).join(" ")
  return words.every((word) => haystack.includes(word) || (/^\d{3,}$/.test(word) && numbers.includes(word)))
}
