import type { BusinessUnit } from "@prisma/client"

export type AdminNavItem = {
  label: string
  href?: string
  permissionKey?: string
  children?: AdminNavItem[]
}

export type AdminNavConfig = {
  mainItems: AdminNavItem[]
  structureItems: AdminNavItem[]
}

export function getAdminNav(bu: BusinessUnit): AdminNavItem[] {
  const config = getAdminNavConfig(bu)
  return [...config.mainItems, ...config.structureItems]
}

export function getAdminNavConfig(bu: BusinessUnit): AdminNavConfig {
  const prefix = bu === "TRADING" ? "/admin/trading" : "/admin/amen"
  const buKey = bu.toLowerCase()

  const baseItems: AdminNavItem[] = [
    {
      label: "Dashboard",
      href: prefix,
    },
  ]

  // Items spécifiques à Trading - Organisés selon le workflow métier
  const tradingItems: AdminNavItem[] =
    bu === "TRADING"
      ? [
          // 1. Catalogue & Contenu
          {
            label: "CMS / Site Web",
            children: [
              {
                label: "Articles",
                href: `${prefix}/articles`,
                permissionKey: `${buKey}:cms:read`,
              },
              {
                label: "Témoignages",
                href: `${prefix}/testimonials`,
                permissionKey: `${buKey}:cms:read`,
              },
              {
                label: "Véhicules neufs",
                href: `${prefix}/vehicles/neuf`,
                permissionKey: `${buKey}:vehicles:read`,
              },
              {
                label: "Véhicules d'occasion",
                href: `${prefix}/vehicles/occasion`,
                permissionKey: `${buKey}:vehicles:read`,
              },
              {
                label: "Versions",
                href: `${prefix}/vehicles/versions`,
                permissionKey: `${buKey}:vehicles:read`,
              },
              {
                label: "Marques & modèles",
                href: `${prefix}/vehicles/brands`,
                permissionKey: `${buKey}:vehicles:read`,
              },
            ],
          },
          // 5. Ventes
          {
            label: "Ventes",
            href: `${prefix}/ventes`,
            permissionKey: `${buKey}:ventes:read`,
          },
          // 7. Trading Auto
          {
            label: "Trading Auto",
            href: `${prefix}/trading-auto`,
            permissionKey: `${buKey}:trading_auto:read`,
          },
          // 8. Produits
          {
            label: "Produits",
            href: `${prefix}/products`,
            permissionKey: `${buKey}:products:read`,
          },
          // 9. Conformité
          {
            label: "Conformité Dubai",
            href: `${prefix}/compliance`,
            permissionKey: `${buKey}:compliance:read`,
          },
          // 10. Analytics
          {
            label: "Analytics",
            href: `${prefix}/analytics`,
            permissionKey: `${buKey}:analytics:read`,
          },
          // 11. Facturation (ordre logique : Devis → Proforma → Factures)
          {
            label: "Facturation",
            children: [
              {
                label: "Devis",
                href: `${prefix}/facturation/devis`,
                permissionKey: `${buKey}:devis:read`,
              },
              {
                label: "Proforma",
                href: `${prefix}/facturation/proforma`,
                permissionKey: `${buKey}:facturation:read`,
              },
              {
                label: "Factures",
                href: `${prefix}/facturation/factures`,
                permissionKey: `${buKey}:facturation:read`,
              },
            ],
          },
          // 12. Dépenses
          {
            label: "Dépenses",
            href: `${prefix}/depenses`,
            permissionKey: `${buKey}:expenses:read`,
          },
        ]
      : []

  // Items spécifiques à Amen - Domaines d'intervention
  const amenItems: AdminNavItem[] =
    bu === "AMEN"
      ? [
          {
            label: "Dossiers",
            href: `${prefix}/dossiers`,
            permissionKey: `${buKey}:dossiers:read`,
          },
          {
            label: "Veille Légale",
            href: `${prefix}/articles`,
            permissionKey: `${buKey}:cms:read`,
          },
          {
            label: "Facturation",
            children: [
              {
                label: "Devis",
                href: `${prefix}/facturation/devis`,
                permissionKey: `${buKey}:devis:read`,
              },
              {
                label: "Factures",
                href: `${prefix}/facturation/factures`,
                permissionKey: `${buKey}:facturation:read`,
              },
            ],
          },
          {
            label: "Dépenses",
            href: `${prefix}/depenses`,
            permissionKey: `${buKey}:expenses:read`,
          },
          {
            label: "Optimisation FCR",
            href: `${prefix}/fcr`,
            permissionKey: `${buKey}:fcr:read`,
          },
          {
            label: "Sourcing Élite",
            href: `${prefix}/sourcing`,
            permissionKey: `${buKey}:sourcing:read`,
          },
          {
            label: "Gestion des Risques",
            href: `${prefix}/risques`,
            permissionKey: `${buKey}:risques:read`,
          },
          {
            label: "Ingénierie Administrative",
            href: `${prefix}/administratif`,
            permissionKey: `${buKey}:administratif:read`,
          },
          {
            label: "Véhicules Électriques & Hybrides",
            href: `${prefix}/vehicules-verts`,
            permissionKey: `${buKey}:vehicules-verts:read`,
          },
          {
            label: "Voiture FAMILLE",
            href: `${prefix}/voiture-famille`,
            permissionKey: `${buKey}:voiture-famille:read`,
          },
        ]
      : []

  // Section Structure - Items à afficher en bas de la sidebar
  const structureItems: AdminNavItem[] = [
    // Partenaires
    bu === "TRADING"
      ? {
          label: "Partenaires",
          children: [
            {
              label: "Tous les partenaires",
              href: `${prefix}/partenaires`,
              permissionKey: `${buKey}:partenaires:read`,
            },
            {
              label: "Transitaires",
              href: `${prefix}/partenaires?type=TRANSPORTEUR`,
              permissionKey: `${buKey}:partenaires:read`,
            },
            {
              label: "Fournisseurs",
              href: `${prefix}/partenaires?type=FOURNISSEUR`,
              permissionKey: `${buKey}:partenaires:read`,
            },
            {
              label: "Commerçants",
              href: `${prefix}/partenaires?type=COMMERCANT`,
              permissionKey: `${buKey}:partenaires:read`,
            },
            {
              label: "Amen Global Assistance",
              href: `${prefix}/partenaires/amen`,
              permissionKey: `${buKey}:partenaires:read`,
            },
          ],
        }
      : {
          label: "Partenaires Logistiques",
          href: `${prefix}/partenaires`,
          permissionKey: `${buKey}:partenaires:read`,
        },
    // Clients (pour Trading et AMEN)
    {
      label: "Clients",
      href: `${prefix}/clients`,
      permissionKey: `${buKey}:users:read`,
    },
    // Workflows (pour Trading et AMEN)
    ...(bu === "TRADING"
      ? [
          {
            label: "Workflows",
            children: [
              {
                label: "Tous les workflows",
                href: `${prefix}/workflows`,
                permissionKey: `${buKey}:ventes:read`,
              },
              {
                label: "Templates",
                href: `${prefix}/workflows/templates`,
                permissionKey: `${buKey}:ventes:read`,
              },
            ],
          },
        ]
      : bu === "AMEN"
      ? [
          {
            label: "Workflows",
            children: [
              {
                label: "Tous les workflows",
                href: `${prefix}/workflows`,
                permissionKey: `${buKey}:workflows:read`,
              },
              {
                label: "Templates",
                href: `${prefix}/workflows/templates`,
                permissionKey: `${buKey}:workflows:read`,
              },
            ],
          },
        ]
      : []),
    // Paramètres
    {
      label: "Paramètres",
      children: [
        {
          label: "Paramètres",
          href: `${prefix}/settings`,
          permissionKey: `${buKey}:settings:read`,
        },
        {
          label: "Utilisateurs",
          href: `${prefix}/users`,
          permissionKey: `${buKey}:users:read`,
        },
        {
          label: "Rôles",
          href: `${prefix}/roles`,
          permissionKey: `${buKey}:roles:read`,
        },
        {
          label: "Permissions",
          href: `${prefix}/permissions`,
          permissionKey: `${buKey}:permissions:read`,
        },
      ],
    },
  ]

  return {
    mainItems: [
      ...baseItems,
      ...tradingItems,
      ...amenItems,
      {
        label: "Drive",
        href: `${prefix}/documents`,
        permissionKey: `${buKey}:documents:read`,
      },
    ],
    structureItems,
  }
}



