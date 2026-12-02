import { DocumentType } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"

/**
 * Mappe chaque étape du workflow à un type de document par défaut
 */
export function getDefaultDocumentTypeForStep(step: WorkflowStep | string): DocumentType {
  const stepStr = typeof step === "string" ? step.toUpperCase() : step

  // Mapping des étapes aux types de documents
  const stepToDocumentType: Record<string, DocumentType> = {
    // Inspection
    INSPECTION_REQUESTED: DocumentType.CERTIFICAT_CONFORMITE,
    INSPECTION_COMPLETED: DocumentType.CERTIFICAT_CONFORMITE,
    
    // Bill of Lading
    BL_PREPARED: DocumentType.BL,
    BL_PREPARED_FOR_SUPPLIER: DocumentType.BL,
    BL_AMENDED: DocumentType.BL,
    BL_CHANGED_FOR_CLIENT: DocumentType.BL,
    
    // Documents généraux
    DOCUMENTS_RECEIVED: DocumentType.OTHER,
    SUPPLIER_DOCUMENTS_RECEIVED: DocumentType.OTHER,
    
    // Factures
    INVOICE_ISSUED: DocumentType.FACTURE_COMMERCIALE,
    INVOICE_ISSUED_TO_CLIENT: DocumentType.FACTURE_COMMERCIALE,
    SUPPLIER_INVOICE_RECEIVED: DocumentType.FACTURE_COMMERCIALE,
    
    // Certificats
    CUSTOMS_CLEARANCE: DocumentType.CERTIFICAT_DOUANE,
    HOMOLOGATION: DocumentType.CERTIFICAT_CONFORMITE,
    
    // Transport
    PORT_ARRIVAL: DocumentType.AWB,
    INTERMEDIATE_TRANSIT: DocumentType.CMR,
    LOGISTICS_STARTED: DocumentType.AWB,
    
    // Documents client
    ORDER_PLACED: DocumentType.OTHER,
    PAYMENT_TERMS_SET: DocumentType.OTHER,
    CLIENT_PAYMENT_RECEIVED: DocumentType.OTHER,
    SUPPLIER_PAYMENT_SENT: DocumentType.OTHER,
    PAYMENT_RECEIVED: DocumentType.OTHER,
    
    // Par défaut
    COMPLETED: DocumentType.OTHER,
  }

  return stepToDocumentType[stepStr] || DocumentType.OTHER
}

/**
 * Génère un nom de document automatique basé sur l'étape et le nom du fichier
 */
export function generateDocumentName(
  step: WorkflowStep | string,
  fileName: string,
  saleNumber?: string
): string {
  const stepStr = typeof step === "string" ? step : step
  
  // Extraire l'extension du fichier
  const fileExtension = fileName.split('.').pop() || ''
  const baseFileName = fileName.replace(/\.[^/.]+$/, '')
  
  // Mapping des étapes aux préfixes de nom
  const stepToPrefix: Record<string, string> = {
    INSPECTION_REQUESTED: "Inspection",
    INSPECTION_COMPLETED: "Inspection",
    BL_PREPARED: "BL",
    BL_PREPARED_FOR_SUPPLIER: "BL-Fournisseur",
    BL_AMENDED: "BL-Amended",
    BL_CHANGED_FOR_CLIENT: "BL-Client",
    DOCUMENTS_RECEIVED: "Documents",
    SUPPLIER_DOCUMENTS_RECEIVED: "Documents-Fournisseur",
    INVOICE_ISSUED: "Facture",
    INVOICE_ISSUED_TO_CLIENT: "Facture-Client",
    SUPPLIER_INVOICE_RECEIVED: "Facture-Fournisseur",
    CUSTOMS_CLEARANCE: "Douane",
    HOMOLOGATION: "Homologation",
    PORT_ARRIVAL: "Port",
    INTERMEDIATE_TRANSIT: "Transit",
    LOGISTICS_STARTED: "Logistique",
    ORDER_PLACED: "Commande",
    PAYMENT_TERMS_SET: "Paiement",
    CLIENT_PAYMENT_RECEIVED: "Paiement-Client",
    SUPPLIER_PAYMENT_SENT: "Paiement-Fournisseur",
    PAYMENT_RECEIVED: "Paiement",
    COMPLETED: "Final",
  }

  const prefix = stepToPrefix[stepStr] || "Document"
  const date = new Date().toISOString().split('T')[0].replace(/-/g, '')
  
  // Si on a un numéro de vente, l'inclure
  if (saleNumber) {
    return `${prefix}-${saleNumber}-${date}.${fileExtension}`
  }
  
  // Sinon, utiliser le nom du fichier original avec le préfixe
  return `${prefix}-${baseFileName}.${fileExtension}`
}
