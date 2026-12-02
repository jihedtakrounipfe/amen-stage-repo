/**
 * Script de seed pour créer les templates de workflows AMEN
 * Adaptés au métier AMEN (dossiers avec étapes CONSEIL, SOURCING, TRANSFERT, TRANSIT, HOMOLOGATION, LIVRAISON)
 */

import { PrismaClient, BusinessUnit, SaleType } from "@prisma/client"

const prisma = new PrismaClient()

// Définition du workflow AMEN standard (basé sur les DossierStep)
// Utilisation de stepKeys qui correspondent aux DossierStep pour AMEN
const amenWorkflowSteps = [
  {
    stepKey: "CONSEIL",
    label: "Conseil",
    description: "Phase de conseil et d'analyse des besoins du client. Évaluation de l'éligibilité FCR, calcul des économies potentielles, conseil sur le modèle adapté",
    order: 1,
    required: true,
    optional: false,
    dependsOn: [],
    requiredDocuments: [],
  },
  {
    stepKey: "SOURCING",
    label: "Sourcing",
    description: "Recherche et sélection du véhicule, négociation avec le fournisseur, validation du prix et des conditions d'achat",
    order: 2,
    required: true,
    optional: false,
    dependsOn: ["CONSEIL"],
    requiredDocuments: ["FACTURE_COMMERCIALE"],
  },
  {
    stepKey: "TRANSFERT",
    label: "Transfert",
    description: "Transfert bancaire et paiement au fournisseur. Vérification de la réception des fonds et confirmation de l'achat",
    order: 3,
    required: true,
    optional: false,
    dependsOn: ["SOURCING"],
    requiredDocuments: [],
  },
  {
    stepKey: "TRANSIT",
    label: "Transit",
    description: "Transport du véhicule depuis le fournisseur jusqu'à la destination. Suivi du transport, gestion des documents de transit (BL, CMR)",
    order: 4,
    required: true,
    optional: false,
    dependsOn: ["TRANSFERT"],
    requiredDocuments: ["BL", "CMR"],
  },
  {
    stepKey: "HOMOLOGATION",
    label: "Homologation",
    description: "Dédouanement et homologation du véhicule. Obtention des certificats de conformité, validation ATI, finalisation des démarches douanières",
    order: 5,
    required: true,
    optional: false,
    dependsOn: ["TRANSIT"],
    requiredDocuments: ["CERTIFICAT_CONFORMITE", "CERTIFICAT_DOUANE"],
  },
  {
    stepKey: "LIVRAISON",
    label: "Livraison",
    description: "Livraison du véhicule au client final. Remise des clés, des documents et finalisation du dossier",
    order: 6,
    required: true,
    optional: false,
    dependsOn: ["HOMOLOGATION"],
    requiredDocuments: [],
  },
]

async function seedAmenWorkflows() {
  console.log("🌱 Création des templates de workflows AMEN...")

  try {
    // Template workflow standard AMEN (DIRECTE)
    const standardTemplate = await prisma.workflowTemplate.upsert({
      where: {
        id: "amen-default-direct",
      },
      update: {
        name: "Workflow Standard AMEN",
        description: "Workflow standard pour les dossiers AMEN (De la Banque à la Clé)",
        saleType: SaleType.DIRECTE,
        businessUnit: BusinessUnit.AMEN,
        isDefault: true,
        isActive: true,
      },
      create: {
        id: "amen-default-direct",
        name: "Workflow Standard AMEN",
        description: "Workflow standard pour les dossiers AMEN (De la Banque à la Clé)",
        saleType: SaleType.DIRECTE,
        businessUnit: BusinessUnit.AMEN,
        isDefault: true,
        isActive: true,
      },
    })

    // Supprimer les anciennes étapes si elles existent
    await prisma.workflowTemplateStep.deleteMany({
      where: { templateId: standardTemplate.id },
    })

    // Créer les étapes pour le workflow standard
    for (const step of amenWorkflowSteps) {
      await prisma.workflowTemplateStep.create({
        data: {
          templateId: standardTemplate.id,
          stepKey: step.stepKey,
          label: step.label,
          description: step.description,
          order: step.order,
          required: step.required,
          optional: step.optional,
          dependsOn: step.dependsOn.length > 0 ? JSON.parse(JSON.stringify(step.dependsOn)) : null,
          requiredDocuments:
            step.requiredDocuments.length > 0
              ? JSON.parse(JSON.stringify(step.requiredDocuments))
              : null,
        },
      })
    }

    console.log(`✅ Template standard créé avec ${amenWorkflowSteps.length} étapes`)

    // Template workflow FCR (pour les régimes FCR)
    const fcrTemplate = await prisma.workflowTemplate.upsert({
      where: {
        id: "amen-fcr-direct",
      },
      update: {
        name: "Workflow FCR AMEN",
        description: "Workflow adapté pour les dossiers FCR avec étapes spécifiques",
        saleType: SaleType.DIRECTE,
        businessUnit: BusinessUnit.AMEN,
        isDefault: false,
        isActive: true,
      },
      create: {
        id: "amen-fcr-direct",
        name: "Workflow FCR AMEN",
        description: "Workflow adapté pour les dossiers FCR avec étapes spécifiques",
        saleType: SaleType.DIRECTE,
        businessUnit: BusinessUnit.AMEN,
        isDefault: false,
        isActive: true,
      },
    })

    // Supprimer les anciennes étapes si elles existent
    await prisma.workflowTemplateStep.deleteMany({
      where: { templateId: fcrTemplate.id },
    })

    // Créer les étapes pour le workflow FCR (identique au standard pour l'instant)
    for (const step of amenWorkflowSteps) {
      await prisma.workflowTemplateStep.create({
        data: {
          templateId: fcrTemplate.id,
          stepKey: step.stepKey,
          label: step.label,
          description: step.description,
          order: step.order,
          required: step.required,
          optional: step.optional,
          dependsOn: step.dependsOn.length > 0 ? JSON.parse(JSON.stringify(step.dependsOn)) : null,
          requiredDocuments:
            step.requiredDocuments.length > 0
              ? JSON.parse(JSON.stringify(step.requiredDocuments))
              : null,
        },
      })
    }

    console.log(`✅ Template FCR créé avec ${amenWorkflowSteps.length} étapes`)

    // Template workflow Électrique/Hybride
    const electricTemplate = await prisma.workflowTemplate.upsert({
      where: {
        id: "amen-electric-direct",
      },
      update: {
        name: "Workflow Électrique/Hybride AMEN",
        description: "Workflow adapté pour les véhicules électriques et hybrides avec démarches spécifiques d'homologation",
        saleType: SaleType.DIRECTE,
        businessUnit: BusinessUnit.AMEN,
        isDefault: false,
        isActive: true,
      },
      create: {
        id: "amen-electric-direct",
        name: "Workflow Électrique/Hybride AMEN",
        description: "Workflow adapté pour les véhicules électriques et hybrides avec démarches spécifiques d'homologation",
        saleType: SaleType.DIRECTE,
        businessUnit: BusinessUnit.AMEN,
        isDefault: false,
        isActive: true,
      },
    })

    // Supprimer les anciennes étapes si elles existent
    await prisma.workflowTemplateStep.deleteMany({
      where: { templateId: electricTemplate.id },
    })

    // Créer les étapes pour le workflow électrique (identique au standard pour l'instant)
    for (const step of amenWorkflowSteps) {
      await prisma.workflowTemplateStep.create({
        data: {
          templateId: electricTemplate.id,
          stepKey: step.stepKey,
          label: step.label,
          description: step.description,
          order: step.order,
          required: step.required,
          optional: step.optional,
          dependsOn: step.dependsOn.length > 0 ? JSON.parse(JSON.stringify(step.dependsOn)) : null,
          requiredDocuments:
            step.requiredDocuments.length > 0
              ? JSON.parse(JSON.stringify(step.requiredDocuments))
              : null,
        },
      })
    }

    console.log(`✅ Template Électrique/Hybride créé avec ${amenWorkflowSteps.length} étapes`)

    // Template workflow Voiture FAMILLE (pour le programme gouvernemental)
    const familleWorkflowSteps = [
      {
        stepKey: "CONSEIL",
        label: "Conseil",
        description: "Phase de conseil et vérification de l'éligibilité au programme gouvernemental 'Voiture pour chaque famille'. Validation des critères d'éligibilité et des documents requis",
        order: 1,
        required: true,
        optional: false,
        dependsOn: [],
        requiredDocuments: ["CIN", "PASSPORT"],
      },
      {
        stepKey: "SOURCING",
        label: "Sourcing",
        description: "Recherche et sélection du véhicule éligible au programme, négociation avec le fournisseur, validation du prix conforme aux critères du programme",
        order: 2,
        required: true,
        optional: false,
        dependsOn: ["CONSEIL"],
        requiredDocuments: ["FACTURE_COMMERCIALE"],
      },
      {
        stepKey: "TRANSFERT",
        label: "Transfert",
        description: "Transfert bancaire et paiement au fournisseur. Vérification de la réception des fonds et confirmation de l'achat dans le cadre du programme",
        order: 3,
        required: true,
        optional: false,
        dependsOn: ["SOURCING"],
        requiredDocuments: [],
      },
      {
        stepKey: "TRANSIT",
        label: "Transit",
        description: "Transport du véhicule depuis le fournisseur jusqu'à la destination. Suivi du transport, gestion des documents de transit (BL, CMR) pour le programme gouvernemental",
        order: 4,
        required: true,
        optional: false,
        dependsOn: ["TRANSFERT"],
        requiredDocuments: ["BL", "CMR"],
      },
      {
        stepKey: "HOMOLOGATION",
        label: "Homologation",
        description: "Dédouanement et homologation du véhicule dans le cadre du programme. Obtention des certificats de conformité, validation ATI, finalisation des démarches douanières spécifiques au programme",
        order: 5,
        required: true,
        optional: false,
        dependsOn: ["TRANSIT"],
        requiredDocuments: ["CERTIFICAT_CONFORMITE", "CERTIFICAT_DOUANE"],
      },
      {
        stepKey: "LIVRAISON",
        label: "Livraison",
        description: "Livraison du véhicule au bénéficiaire du programme. Remise des clés, des documents officiels du programme et finalisation du dossier",
        order: 6,
        required: true,
        optional: false,
        dependsOn: ["HOMOLOGATION"],
        requiredDocuments: [],
      },
    ]

    const familleTemplate = await prisma.workflowTemplate.upsert({
      where: {
        id: "amen-famille-direct",
      },
      update: {
        name: "Workflow Voiture FAMILLE AMEN",
        description: "Workflow adapté pour le programme gouvernemental 'Voiture pour chaque famille' avec validation d'éligibilité et suivi spécifique",
        saleType: SaleType.DIRECTE,
        businessUnit: BusinessUnit.AMEN,
        isDefault: false,
        isActive: true,
      },
      create: {
        id: "amen-famille-direct",
        name: "Workflow Voiture FAMILLE AMEN",
        description: "Workflow adapté pour le programme gouvernemental 'Voiture pour chaque famille' avec validation d'éligibilité et suivi spécifique",
        saleType: SaleType.DIRECTE,
        businessUnit: BusinessUnit.AMEN,
        isDefault: false,
        isActive: true,
      },
    })

    // Supprimer les anciennes étapes si elles existent
    await prisma.workflowTemplateStep.deleteMany({
      where: { templateId: familleTemplate.id },
    })

    // Créer les étapes pour le workflow Voiture FAMILLE
    for (const step of familleWorkflowSteps) {
      await prisma.workflowTemplateStep.create({
        data: {
          templateId: familleTemplate.id,
          stepKey: step.stepKey,
          label: step.label,
          description: step.description,
          order: step.order,
          required: step.required,
          optional: step.optional,
          dependsOn: step.dependsOn.length > 0 ? JSON.parse(JSON.stringify(step.dependsOn)) : null,
          requiredDocuments:
            step.requiredDocuments.length > 0
              ? JSON.parse(JSON.stringify(step.requiredDocuments))
              : null,
        },
      })
    }

    console.log(`✅ Template Voiture FAMILLE créé avec ${familleWorkflowSteps.length} étapes`)

    console.log("\n✨ Seed terminé avec succès!")
    console.log("\n📊 Résumé:")
    console.log(`   - Template standard: ${standardTemplate.name} (${amenWorkflowSteps.length} étapes)`)
    console.log(`   - Template FCR: ${fcrTemplate.name} (${amenWorkflowSteps.length} étapes)`)
    console.log(`   - Template Électrique/Hybride: ${electricTemplate.name} (${amenWorkflowSteps.length} étapes)`)
    console.log(`   - Template Voiture FAMILLE: ${familleTemplate.name} (${familleWorkflowSteps.length} étapes)`)
  } catch (error: any) {
    console.error("❌ Erreur lors du seed:", error)
    throw error
  }
}

seedAmenWorkflows()
  .catch((e) => {
    console.error("❌ Erreur:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
