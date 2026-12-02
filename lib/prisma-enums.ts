/**
 * Manual enum definitions for Prisma enums that aren't used in model fields
 * Prisma only generates enums that are used as field types in models.
 * These enums are defined in the schema but used as strings in the models for flexibility.
 */

export enum WorkflowStep {
  ORDER_PLACED = "ORDER_PLACED",
  PAYMENT_TERMS_SET = "PAYMENT_TERMS_SET",
  CLIENT_PAYMENT_RECEIVED = "CLIENT_PAYMENT_RECEIVED",
  SUPPLIER_PAYMENT_SENT = "SUPPLIER_PAYMENT_SENT",
  SUPPLIER_INVOICE_RECEIVED = "SUPPLIER_INVOICE_RECEIVED",
  SUPPLIER_DOCUMENTS_RECEIVED = "SUPPLIER_DOCUMENTS_RECEIVED",
  BL_PREPARED_FOR_SUPPLIER = "BL_PREPARED_FOR_SUPPLIER",
  INSPECTION_REQUESTED = "INSPECTION_REQUESTED",
  INSPECTION_COMPLETED = "INSPECTION_COMPLETED",
  BL_PREPARED = "BL_PREPARED",
  BL_AMENDED = "BL_AMENDED",
  BL_CHANGED_FOR_CLIENT = "BL_CHANGED_FOR_CLIENT",
  DOCUMENTS_RECEIVED = "DOCUMENTS_RECEIVED",
  PAYMENT_RECEIVED = "PAYMENT_RECEIVED",
  INVOICE_ISSUED = "INVOICE_ISSUED",
  INVOICE_ISSUED_TO_CLIENT = "INVOICE_ISSUED_TO_CLIENT",
  PORT_ARRIVAL = "PORT_ARRIVAL",
  INTERMEDIATE_TRANSIT = "INTERMEDIATE_TRANSIT",
  CUSTOMS_CLEARANCE = "CUSTOMS_CLEARANCE",
  HOMOLOGATION = "HOMOLOGATION",
  LOGISTICS_STARTED = "LOGISTICS_STARTED",
  COMPLETED = "COMPLETED",
}

export enum NotificationChannel {
  IN_APP = "IN_APP",
  EMAIL = "EMAIL",
}

// Re-export from @prisma/client for enums that ARE generated
export {
  NotificationTrigger,
  NotificationRecipientType,
  NotificationStatus,
  SaleType,
  PaymentMethod,
  PaymentStatus,
  Incoterm,
  DocumentType,
  IssueType,
  IssueSeverity,
  IssueStatus,
  BusinessUnit,
} from "@prisma/client"



