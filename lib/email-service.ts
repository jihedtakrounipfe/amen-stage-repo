/**
 * Service d'envoi d'emails pour les notifications de workflow
 * Supporte Resend (API) et SMTP (fallback)
 */

import { BusinessUnit } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import type { SiteSettingsData } from "@/app/actions/settings"

interface EmailRecipient {
  email: string
  name?: string
}

interface EmailTemplate {
  subject: string
  body: string
}

interface WorkflowContext {
  stepKey: string
  saleId: string
  saleNumber?: string
  clientName?: string
  stepLabel?: string
  businessUnit?: BusinessUnit
  [key: string]: any
}

interface EmailConfig {
  provider: "resend" | "smtp" | "console"
  resendApiKey?: string
  smtp?: {
    host: string
    port: number
    secure: boolean
    requireTls?: boolean
    auth: {
      user: string
      pass: string
    }
  }
  from: {
    email: string
    name: string
  }
}

/**
 * Configuration email par business unit (env + réglages admin en base)
 */
export async function getEmailConfig(
  businessUnit: BusinessUnit = BusinessUnit.AMEN,
): Promise<EmailConfig> {
  const isAmen = businessUnit === BusinessUnit.AMEN

  const unwrap = (value?: string | null) => {
    if (!value) return undefined
    const trimmed = value.trim()
    if (
      (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'"))
    ) {
      return trimmed.slice(1, -1)
    }
    return trimmed
  }

  let dbSmtp: SiteSettingsData["smtp"] | undefined
  try {
    const record = await prisma.siteSetting.findUnique({
      where: { businessUnit },
    })
    if (record?.data && typeof record.data === "object") {
      dbSmtp = (record.data as SiteSettingsData).smtp
    }
  } catch (error) {
    console.warn("Could not load SMTP settings from database:", error)
  }

  const resendApiKey = isAmen
    ? process.env.RESEND_API_KEY_AMEN || process.env.RESEND_API_KEY
    : process.env.RESEND_API_KEY_TRADING || process.env.RESEND_API_KEY

  // Env prioritaire pour Amen (OVH) — la DB ne doit pas bloquer sans mot de passe
  const smtpHost = isAmen
    ? unwrap(process.env.SMTP_HOST_AMEN) ||
      unwrap(dbSmtp?.host) ||
      unwrap(process.env.SMTP_HOST) ||
      "smtp.mail.ovh.net"
    : unwrap(dbSmtp?.host) ||
      unwrap(process.env.SMTP_HOST_TRADING) ||
      unwrap(process.env.SMTP_HOST)

  const smtpPort = isAmen
    ? parseInt(
        process.env.SMTP_PORT_AMEN ||
          (dbSmtp?.port != null ? String(dbSmtp.port) : "") ||
          process.env.SMTP_PORT ||
          "587",
        10,
      )
    : parseInt(
        (dbSmtp?.port != null ? String(dbSmtp.port) : "") ||
          process.env.SMTP_PORT_TRADING ||
          process.env.SMTP_PORT ||
          "587",
        10,
      )

  const smtpUser = isAmen
    ? unwrap(process.env.SMTP_USER_AMEN) ||
      unwrap(dbSmtp?.user) ||
      unwrap(process.env.SMTP_USER) ||
      "contact@amenglobal.tn"
    : unwrap(dbSmtp?.user) ||
      unwrap(process.env.SMTP_USER_TRADING) ||
      unwrap(process.env.SMTP_USER)

  const smtpPass = isAmen
    ? unwrap(process.env.SMTP_PASS_AMEN) ||
      unwrap(dbSmtp?.pass) ||
      unwrap(process.env.SMTP_PASS)
    : unwrap(dbSmtp?.pass) ||
      unwrap(process.env.SMTP_PASS_TRADING) ||
      unwrap(process.env.SMTP_PASS)

  const fromEmail = isAmen
    ? unwrap(process.env.EMAIL_FROM_AMEN) ||
      unwrap(dbSmtp?.fromEmail) ||
      unwrap(process.env.EMAIL_FROM) ||
      smtpUser ||
      "contact@amenglobal.tn"
    : unwrap(dbSmtp?.fromEmail) ||
      unwrap(process.env.EMAIL_FROM_TRADING) ||
      unwrap(process.env.EMAIL_FROM) ||
      "noreply@tradingcampany.com"

  const fromName = isAmen
    ? unwrap(process.env.EMAIL_FROM_NAME_AMEN) ||
      unwrap(dbSmtp?.fromName) ||
      "Amen Global Assistance"
    : unwrap(dbSmtp?.fromName) ||
      unwrap(process.env.EMAIL_FROM_NAME_TRADING) ||
      "Tritonis Motors"

  // Port 465 = SSL (secure true). Port 587 = STARTTLS (secure false + requireTLS).
  const smtpSecure = isAmen
    ? process.env.SMTP_SECURE_AMEN === "true"
      ? true
      : process.env.SMTP_SECURE_AMEN === "false"
        ? false
        : smtpPort === 465
    : dbSmtp?.secure !== undefined
      ? dbSmtp.secure
      : smtpPort === 465

  const requireTls = smtpPort === 587 && !smtpSecure

  let provider: "resend" | "smtp" | "console" = "console"

  if (smtpHost && smtpUser && smtpPass) {
    provider = "smtp"
  } else if (resendApiKey) {
    provider = "resend"
  }

  return {
    provider,
    resendApiKey,
    smtp:
      smtpHost && smtpUser && smtpPass
        ? {
            host: smtpHost,
            port: smtpPort,
            secure: smtpSecure,
            requireTls,
            auth: {
              user: smtpUser,
              pass: smtpPass,
            },
          }
        : undefined,
    from: {
      email: fromEmail,
      name: fromName,
    },
  }
}

/**
 * Envoie un email via Resend
 */
async function sendViaResend(
  config: EmailConfig,
  to: string,
  subject: string,
  html: string,
  recipientName?: string
): Promise<void> {
  if (!config.resendApiKey) {
    throw new Error("Resend API key not configured")
  }

  // Import dynamique de resend
  const { Resend } = await import("resend")
  const resend = new Resend(config.resendApiKey)

  await resend.emails.send({
    from: `${config.from.name} <${config.from.email}>`,
    to: recipientName ? `${recipientName} <${to}>` : to,
    subject,
    html,
  })
}

/**
 * Envoie un email via SMTP
 */
async function sendViaSMTP(
  config: EmailConfig,
  to: string,
  subject: string,
  html: string,
  recipientName?: string,
  replyTo?: string,
): Promise<void> {
  if (!config.smtp) {
    throw new Error("SMTP not configured")
  }

  // Import dynamique de nodemailer
  const nodemailer = await import("nodemailer")
  const createTransport = nodemailer.default?.createTransport || nodemailer.createTransport

  const transporter = createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    requireTLS: config.smtp.requireTls || false,
    auth: config.smtp.auth,
  })

  await transporter.sendMail({
    from: `"${config.from.name}" <${config.from.email}>`,
    to: recipientName ? `${recipientName} <${to}>` : to,
    replyTo: replyTo || undefined,
    subject,
    html,
  })
}

/**
 * Envoie un email (utilise le provider configuré)
 */
export async function sendEmail(
  config: EmailConfig,
  to: string,
  subject: string,
  html: string,
  recipientName?: string,
  replyTo?: string,
): Promise<void> {
  try {
    switch (config.provider) {
      case "resend":
        await sendViaResend(config, to, subject, html, recipientName)
        break
      case "smtp":
        await sendViaSMTP(config, to, subject, html, recipientName, replyTo)
        break
      case "console":
      default:
        console.error("📧 EMAIL NOT SENT — provider=console (SMTP non configuré)", {
          to,
          subject,
          from: config.from,
        })
        break
    }
  } catch (error: any) {
    console.error("Error sending email:", error)
    if (config.provider !== "console") {
      throw error
    }
  }
}

/**
 * Envoie une notification email
 */
export async function sendEmailNotification(
  rule: {
    template: EmailTemplate
    trigger: string
  },
  recipients: EmailRecipient[],
  workflow: any,
  context: WorkflowContext
): Promise<void> {
  // Déterminer le business unit
  const businessUnit = context.businessUnit || workflow.sale?.businessUnit || BusinessUnit.AMEN
  const config = await getEmailConfig(businessUnit)

  // Variables disponibles dans les templates
  const variables = {
    stepLabel: context.stepLabel || context.stepKey,
    saleNumber: context.saleNumber || workflow.sale?.saleNumber || "N/A",
    clientName: context.clientName || workflow.sale?.client?.name || "Client",
    stepKey: context.stepKey,
    saleId: context.saleId,
    ...context,
  }

  // Remplacer les variables dans le template
  let subject = rule.template.subject
  let body = rule.template.body

  for (const [key, value] of Object.entries(variables)) {
    const regex = new RegExp(`\\{${key}\\}`, "g")
    subject = subject.replace(regex, String(value))
    body = body.replace(regex, String(value))
  }

  // Envoyer à chaque destinataire
  for (const recipient of recipients) {
    await sendEmail(config, recipient.email, subject, body, recipient.name)
  }
}

/**
 * Valide un template d'email
 */
export function validateEmailTemplate(template: EmailTemplate): {
  isValid: boolean
  errors: string[]
} {
  const errors: string[] = []

  if (!template.subject || template.subject.trim().length === 0) {
    errors.push("Le sujet est requis")
  }

  if (!template.body || template.body.trim().length === 0) {
    errors.push("Le corps du message est requis")
  }

  return {
    isValid: errors.length === 0,
    errors,
  }
}

/**
 * Liste des variables disponibles dans les templates
 */
export const EMAIL_TEMPLATE_VARIABLES = {
  stepLabel: "Label de l'étape",
  stepKey: "Clé de l'étape",
  saleNumber: "Numéro de vente",
  saleId: "ID de la vente",
  clientName: "Nom du client",
  clientEmail: "Email du client",
  accessToken: "Token d'accès client",
  accessUrl: "URL d'accès avec token",
} as const

/**
 * Génère le template HTML pour le token d'accès client (Amen)
 */
function getAmenAccessTokenTemplate(
  accessUrl: string,
  accessToken: string,
  context: {
    saleNumber?: string
    clientName?: string
  }
): string {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000"

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f5f5f5; }
        .container { max-width: 600px; margin: 20px auto; padding: 0; background-color: #ffffff; }
        .header { background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%); color: white; padding: 30px 20px; text-align: center; }
        .header h1 { margin: 0; font-size: 24px; font-weight: 600; }
        .content { padding: 30px 20px; background-color: #ffffff; }
        .button { display: inline-block; padding: 14px 28px; background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%); color: white; text-decoration: none; border-radius: 6px; margin: 20px 0; font-weight: 600; }
        .button:hover { opacity: 0.9; }
        .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; background-color: #f9fafb; }
        .token-box { background-color: #f9fafb; border: 2px dashed #1e40af; padding: 15px; margin: 20px 0; text-align: center; font-family: 'Courier New', monospace; word-break: break-all; border-radius: 4px; }
        .info-box { background-color: #eff6ff; border-left: 4px solid #1e40af; padding: 15px; margin: 20px 0; border-radius: 4px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Amen Global Assistance</h1>
        </div>
        <div class="content">
          <p>Bonjour ${context.clientName || "Client"},</p>
          <p>Vous pouvez maintenant suivre l'avancement de votre opération${
            context.saleNumber ? ` (${context.saleNumber})` : ""
          } en utilisant le lien ci-dessous :</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${accessUrl}" class="button">Accéder au suivi</a>
          </div>
          
          <div class="info-box">
            <p style="margin: 0;"><strong>Code d'accès :</strong></p>
            <div class="token-box">${accessToken}</div>
          </div>
          
          <p>Vous pouvez également accéder à votre suivi en vous rendant sur <a href="${baseUrl}/amen/access">${baseUrl}/amen/access</a> et en saisissant le code d'accès ci-dessus.</p>
          
          <p style="color: #666; font-size: 14px;">Ce lien est valide pendant 90 jours.</p>
        </div>
        <div class="footer">
          <p><strong>Amen Global Assistance</strong></p>
          <p>Cabinet de Conseil et d'Assistance Mandataire</p>
        </div>
      </div>
    </body>
    </html>
  `
}

/**
 * Génère le template HTML pour le token d'accès client (Trading)
 */
function getTradingAccessTokenTemplate(
  accessUrl: string,
  accessToken: string,
  context: {
    saleNumber?: string
    clientName?: string
  }
): string {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000"

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f5f5f5; }
        .container { max-width: 600px; margin: 20px auto; padding: 0; background-color: #ffffff; }
        .header { background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: white; padding: 30px 20px; text-align: center; }
        .header h1 { margin: 0; font-size: 24px; font-weight: 600; }
        .content { padding: 30px 20px; background-color: #ffffff; }
        .button { display: inline-block; padding: 14px 28px; background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: white; text-decoration: none; border-radius: 6px; margin: 20px 0; font-weight: 600; }
        .button:hover { opacity: 0.9; }
        .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; background-color: #f9fafb; }
        .token-box { background-color: #f9fafb; border: 2px dashed #0f172a; padding: 15px; margin: 20px 0; text-align: center; font-family: 'Courier New', monospace; word-break: break-all; border-radius: 4px; }
        .info-box { background-color: #f1f5f9; border-left: 4px solid #0f172a; padding: 15px; margin: 20px 0; border-radius: 4px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Tritonis Motors</h1>
        </div>
        <div class="content">
          <p>Bonjour ${context.clientName || "Client"},</p>
          <p>Vous pouvez maintenant suivre l'avancement de votre opération${
            context.saleNumber ? ` (${context.saleNumber})` : ""
          } en utilisant le lien ci-dessous :</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${accessUrl}" class="button">Accéder au suivi</a>
          </div>
          
          <div class="info-box">
            <p style="margin: 0;"><strong>Code d'accès :</strong></p>
            <div class="token-box">${accessToken}</div>
          </div>
          
          <p>Vous pouvez également accéder à votre suivi en vous rendant sur <a href="${baseUrl}/amen/access">${baseUrl}/amen/access</a> et en saisissant le code d'accès ci-dessus.</p>
          
          <p style="color: #666; font-size: 14px;">Ce lien est valide pendant 90 jours.</p>
        </div>
        <div class="footer">
          <p><strong>Tritonis Motors</strong></p>
          <p>Votre partenaire de confiance pour l'importation automobile</p>
        </div>
      </div>
    </body>
    </html>
  `
}

/**
 * Envoie un email avec un token d'accès client
 */
export async function sendClientAccessTokenEmail(
  recipient: EmailRecipient,
  accessToken: string,
  context: {
    saleNumber?: string
    clientName?: string
    operationId?: string
    businessUnit?: BusinessUnit
  }
): Promise<void> {
  const businessUnit = context.businessUnit || BusinessUnit.AMEN
  const config = await getEmailConfig(businessUnit)

  const baseUrl =
    process.env.NEXT_PUBLIC_BASE_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")

  const accessUrl = `${baseUrl}/amen/access/${accessToken}`

  const subject = `Accès au suivi de votre opération${context.saleNumber ? ` - ${context.saleNumber}` : ""}`

  // Utiliser le template approprié selon le business unit
  const html =
    businessUnit === BusinessUnit.AMEN
      ? getAmenAccessTokenTemplate(accessUrl, accessToken, context)
      : getTradingAccessTokenTemplate(accessUrl, accessToken, context)

  await sendEmail(config, recipient.email, subject, html, recipient.name)
}
