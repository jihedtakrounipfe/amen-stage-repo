export const SHOP_ISSUE_TOPICS = [
  { value: "order", label: "Commande" },
  { value: "shipping", label: "Livraison / suivi" },
  { value: "product", label: "Produit" },
  { value: "payment", label: "Paiement" },
  { value: "account", label: "Compte client" },
  { value: "site", label: "Site / affichage" },
  { value: "other", label: "Autre" },
] as const

export type ShopIssueTopic = (typeof SHOP_ISSUE_TOPICS)[number]["value"]

export const SHOP_ISSUE_STATUS_LABEL = {
  OPEN: "Ouvert",
  IN_PROGRESS: "En cours",
  RESOLVED: "Traité",
} as const

export function shopIssueTopicLabel(topic: string) {
  return SHOP_ISSUE_TOPICS.find((item) => item.value === topic)?.label || topic
}
