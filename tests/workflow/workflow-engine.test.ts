/**
 * Tests unitaires pour le workflow engine
 * 
 * Pour exécuter: npm test -- workflow-engine.test.ts
 */

import {
  getWorkflowForSaleType,
  canProceedToStep,
  validateStepCompletion,
  getRequiredDocuments,
  validateIncotermForSaleType,
  checkPaymentRequirements,
} from "@/lib/workflow-engine"
import { SaleType, Incoterm, PaymentStatus } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"

describe("Workflow Engine", () => {
  describe("getWorkflowForSaleType", () => {
    it("devrait retourner le workflow direct pour une vente directe", async () => {
      const workflow = await getWorkflowForSaleType("DIRECTE")
      expect(workflow.name).toBe("Vente Directe")
      expect(workflow.steps.length).toBeGreaterThan(0)
      expect(workflow.steps[0].step).toBe(WorkflowStep.ORDER_PLACED)
    })

    it("devrait retourner le workflow triangulaire pour une vente triangulaire", async () => {
      const workflow = await getWorkflowForSaleType("TRIANGULAIRE")
      expect(workflow.name).toBe("Vente Triangulaire")
      expect(workflow.steps.length).toBeGreaterThan(0)
      expect(workflow.steps.some((s) => s.step === WorkflowStep.CLIENT_PAYMENT_RECEIVED)).toBe(true)
    })
  })

  describe("canProceedToStep", () => {
    it("devrait permettre de passer à l'étape suivante si les dépendances sont complétées", async () => {
      const result = await canProceedToStep(
        WorkflowStep.ORDER_PLACED,
        WorkflowStep.PAYMENT_TERMS_SET,
        {
          completedSteps: [WorkflowStep.ORDER_PLACED],
          currentStep: WorkflowStep.ORDER_PLACED,
        },
        "DIRECTE"
      )
      expect(result.canProceed).toBe(true)
    })

    it("devrait bloquer si les dépendances ne sont pas complétées", async () => {
      const result = await canProceedToStep(
        WorkflowStep.ORDER_PLACED,
        WorkflowStep.INSPECTION_COMPLETED,
        {
          completedSteps: [WorkflowStep.ORDER_PLACED],
          currentStep: WorkflowStep.ORDER_PLACED,
        },
        "DIRECTE"
      )
      expect(result.canProceed).toBe(false)
      expect(result.reason).toContain("dépendantes")
    })
  })

  describe("validateStepCompletion", () => {
    it("devrait valider une étape sans documents requis", async () => {
      const result = await validateStepCompletion(
        WorkflowStep.ORDER_PLACED,
        {
          completedSteps: [],
          currentStep: WorkflowStep.ORDER_PLACED,
          documents: [],
        },
        "DIRECTE"
      )
      expect(result.isValid).toBe(true)
      expect(result.errors.length).toBe(0)
    })

    it("devrait détecter les documents manquants", async () => {
      const result = await validateStepCompletion(
        WorkflowStep.BL_PREPARED,
        {
          completedSteps: [WorkflowStep.PAYMENT_TERMS_SET],
          currentStep: WorkflowStep.BL_PREPARED,
          documents: [],
        },
        "DIRECTE"
      )
      // Cette étape nécessite un document BL
      expect(result.errors.some((e) => e.includes("Documents manquants"))).toBe(true)
    })
  })

  describe("getRequiredDocuments", () => {
    it("devrait retourner les documents requis pour une étape", () => {
      const docs = getRequiredDocuments(WorkflowStep.BL_PREPARED, "DIRECTE")
      expect(docs).toContain("BL")
    })

    it("devrait retourner un tableau vide si aucun document requis", () => {
      const docs = getRequiredDocuments(WorkflowStep.ORDER_PLACED, "DIRECTE")
      expect(Array.isArray(docs)).toBe(true)
    })
  })

  describe("validateIncotermForSaleType", () => {
    it("devrait valider un Incoterm valide pour vente directe", () => {
      const result = validateIncotermForSaleType(Incoterm.FOB, "DIRECTE")
      expect(result.isValid).toBe(true)
    })

    it("devrait valider un Incoterm valide pour vente triangulaire", () => {
      const result = validateIncotermForSaleType(Incoterm.FOB, "TRIANGULAIRE")
      expect(result.isValid).toBe(true)
    })

    it("devrait rejeter EXW pour vente triangulaire", () => {
      const result = validateIncotermForSaleType(Incoterm.EXW, "TRIANGULAIRE")
      expect(result.isValid).toBe(false)
      expect(result.reason).toContain("EXW")
    })
  })

  describe("checkPaymentRequirements", () => {
    it("devrait permettre de continuer si le paiement est complété", () => {
      const result = checkPaymentRequirements(
        WorkflowStep.BL_PREPARED,
        {
          clientPaymentStatus: PaymentStatus.COMPLETED,
        },
        "DIRECTE"
      )
      expect(result.canProceed).toBe(true)
    })

    it("devrait bloquer si le paiement n'est pas reçu", () => {
      const result = checkPaymentRequirements(
        WorkflowStep.BL_PREPARED,
        {
          clientPaymentStatus: PaymentStatus.PENDING,
        },
        "DIRECTE"
      )
      expect(result.canProceed).toBe(false)
      expect(result.reason).toContain("paiement")
    })
  })
})



