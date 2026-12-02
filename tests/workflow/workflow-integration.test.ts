/**
 * Tests d'intégration pour les workflows
 * 
 * Ces tests vérifient les scénarios complets de workflow
 */

import { SaleType, PaymentMethod, PaymentStatus } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"
import {
  getWorkflowForSaleType,
  canProceedToStepWithValidation,
  validateStepCompletion,
  calculatePaymentSchedule,
} from "@/lib/workflow-engine"

describe("Workflow Integration Tests", () => {
  describe("Scénario: Vente directe complète", () => {
    it("devrait suivre le workflow complet d'une vente directe", async () => {
      const workflow = await getWorkflowForSaleType("DIRECTE")
      const steps = workflow.steps

      // Vérifier que le workflow commence par ORDER_PLACED
      expect(steps[0].step).toBe(WorkflowStep.ORDER_PLACED)

      // Vérifier la progression normale
      let completedSteps: WorkflowStep[] = [WorkflowStep.ORDER_PLACED]
      let currentStep: WorkflowStep = WorkflowStep.ORDER_PLACED

      // Passer à PAYMENT_TERMS_SET
      const canProceed1 = await canProceedToStepWithValidation(
        currentStep,
        WorkflowStep.PAYMENT_TERMS_SET,
        {
          completedSteps,
          currentStep,
          clientPaymentStatus: undefined,
        },
        "DIRECTE"
      )
      expect(canProceed1.canProceed).toBe(true)

      // Simuler la complétion
      completedSteps.push(WorkflowStep.PAYMENT_TERMS_SET)
      currentStep = WorkflowStep.PAYMENT_TERMS_SET

      // Vérifier que BL_PREPARED nécessite un paiement
      const canProceed2 = await canProceedToStepWithValidation(
        currentStep,
        WorkflowStep.BL_PREPARED,
        {
          completedSteps,
          currentStep,
          clientPaymentStatus: PaymentStatus.PENDING,
        },
        "DIRECTE"
      )
      // Devrait être bloqué sans paiement
      expect(canProceed2.canProceed).toBe(false)
    })
  })

  describe("Scénario: Vente triangulaire complète", () => {
    it("devrait suivre le workflow complet d'une vente triangulaire", async () => {
      const workflow = await getWorkflowForSaleType("TRIANGULAIRE")
      const steps = workflow.steps

      // Vérifier les étapes spécifiques au triangulaire
      expect(steps.some((s) => s.step === WorkflowStep.CLIENT_PAYMENT_RECEIVED)).toBe(true)
      expect(steps.some((s) => s.step === WorkflowStep.SUPPLIER_PAYMENT_SENT)).toBe(true)
      expect(steps.some((s) => s.step === WorkflowStep.BL_PREPARED_FOR_SUPPLIER)).toBe(true)
      expect(steps.some((s) => s.step === WorkflowStep.BL_CHANGED_FOR_CLIENT)).toBe(true)
    })

    it("devrait vérifier la séquence de paiements triangulaires", async () => {
      let completedSteps: WorkflowStep[] = [WorkflowStep.ORDER_PLACED, WorkflowStep.PAYMENT_TERMS_SET]
      let currentStep: WorkflowStep = WorkflowStep.PAYMENT_TERMS_SET

      // CLIENT_PAYMENT_RECEIVED nécessite PAYMENT_TERMS_SET
      const canProceed1 = await canProceedToStepWithValidation(
        currentStep,
        WorkflowStep.CLIENT_PAYMENT_RECEIVED,
        {
          completedSteps,
          currentStep,
          clientPaymentStatus: PaymentStatus.COMPLETED,
        },
        "TRIANGULAIRE"
      )
      expect(canProceed1.canProceed).toBe(true)

      // SUPPLIER_PAYMENT_SENT nécessite CLIENT_PAYMENT_RECEIVED
      completedSteps.push(WorkflowStep.CLIENT_PAYMENT_RECEIVED)
      currentStep = WorkflowStep.CLIENT_PAYMENT_RECEIVED

      const canProceed2 = await canProceedToStepWithValidation(
        currentStep,
        WorkflowStep.SUPPLIER_PAYMENT_SENT,
        {
          completedSteps,
          currentStep,
          clientPaymentStatus: PaymentStatus.COMPLETED,
          supplierPaymentStatus: PaymentStatus.COMPLETED,
        },
        "TRIANGULAIRE"
      )
      expect(canProceed2.canProceed).toBe(true)
    })
  })

  describe("Scénario: Inspection optionnelle", () => {
    it("devrait permettre de sauter les étapes d'inspection", async () => {
      const workflow = await getWorkflowForSaleType("DIRECTE")
      const inspectionStep = workflow.steps.find((s) => s.step === WorkflowStep.INSPECTION_REQUESTED)

      expect(inspectionStep).toBeDefined()
      expect(inspectionStep?.optional).toBe(true)
    })

    it("devrait permettre de compléter l'inspection si demandée", async () => {
      let completedSteps: WorkflowStep[] = [
        WorkflowStep.ORDER_PLACED,
        WorkflowStep.PAYMENT_TERMS_SET,
        WorkflowStep.INSPECTION_REQUESTED,
      ]
      let currentStep: WorkflowStep = WorkflowStep.INSPECTION_REQUESTED

      const canProceed = await canProceedToStepWithValidation(
        currentStep,
        WorkflowStep.INSPECTION_COMPLETED,
        {
          completedSteps,
          currentStep,
        },
        "DIRECTE"
      )
      expect(canProceed.canProceed).toBe(true)
    })
  })

  describe("Scénario: Transit intermédiaire", () => {
    it("devrait permettre un transit intermédiaire optionnel", async () => {
      const workflow = await getWorkflowForSaleType("DIRECTE")
      const transitStep = workflow.steps.find((s) => s.step === WorkflowStep.INTERMEDIATE_TRANSIT)

      expect(transitStep).toBeDefined()
      expect(transitStep?.optional).toBe(true)
    })
  })

  describe("Scénario: Calcul des échéances de paiement", () => {
    it("devrait calculer correctement les échéances 30/70", () => {
      const schedule = calculatePaymentSchedule(1000, PaymentMethod.ADVANCE_30_70)
      expect(schedule.length).toBe(2)
      expect(schedule[0].amount).toBe(300)
      expect(schedule[1].amount).toBe(700)
    })

    it("devrait calculer correctement les échéances 50/50", () => {
      const schedule = calculatePaymentSchedule(1000, PaymentMethod.ADVANCE_50_50)
      expect(schedule.length).toBe(2)
      expect(schedule[0].amount).toBe(500)
      expect(schedule[1].amount).toBe(500)
    })

    it("devrait calculer correctement le paiement complet", () => {
      const schedule = calculatePaymentSchedule(1000, PaymentMethod.FULL_PAYMENT_TT)
      expect(schedule.length).toBe(1)
      expect(schedule[0].amount).toBe(1000)
    })
  })
})

