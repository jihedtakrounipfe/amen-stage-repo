import { resolveExportCompanyName } from "@/lib/brand"
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { getOrCreateSettings } from "@/app/actions/settings"
import { BusinessUnit } from "@prisma/client"
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, HeadingLevel, BorderStyle, ShadingType } from "docx"
import { getIncotermLabel } from "@/lib/incoterms"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:devis:read")

    const quote = await prisma.quote.findUnique({
      where: { id },
      include: {
        client: { select: { id: true, name: true, email: true, clientData: true } },
        partner: { select: { id: true, name: true, type: true } },
      },
    })

    if (!quote) {
      return NextResponse.json({ error: "Devis introuvable" }, { status: 404 })
    }

    // Extraire les données du champ JSON items
    const itemsData = (quote.items as any) || {}
    const items = Array.isArray(itemsData.items) ? itemsData.items : []
    const quoteAdditionalData = itemsData.quoteAdditionalData || {}
    
    // Charger les settings Trading
    const { settings } = await getOrCreateSettings(BusinessUnit.TRADING)
    const tradingSettings = (settings.data as any) || {}

    // Données exportateur
    const exportDataFromQuote = quoteAdditionalData.exportData || {}
    const exportData = {
      companyName: exportDataFromQuote.companyName || resolveExportCompanyName(tradingSettings.exportCompanyName),
      address: exportDataFromQuote.address || tradingSettings.exportAddress || "",
      city: exportDataFromQuote.city || tradingSettings.exportCity || "",
      postalCode: exportDataFromQuote.postalCode || tradingSettings.exportPostalCode || "",
      country: exportDataFromQuote.country || tradingSettings.exportCountry || "",
      registrationNumber: exportDataFromQuote.registrationNumber || tradingSettings.exportRegistrationNumber || "",
      eori: exportDataFromQuote.eori || tradingSettings.exportEORI || "",
      vatNumber: exportDataFromQuote.vatNumber || tradingSettings.exportVATNumber || "",
      dubaiLicense: exportDataFromQuote.dubaiLicense || tradingSettings.exportDubaiLicense || "",
      phone: exportDataFromQuote.phone || tradingSettings.exportPhone || "",
      email: exportDataFromQuote.email || tradingSettings.exportEmail || "",
      website: exportDataFromQuote.website || tradingSettings.exportWebsite || "",
    }

    // Données importateur
    const importerDataFromQuote = quoteAdditionalData.importerData || {}
    const clientData = (quote.client.clientData as any) || {}
    const importerData = {
      companyName: importerDataFromQuote.companyName || clientData.companyName || quote.client.name || "",
      address: importerDataFromQuote.address || clientData.billingAddress || clientData.address || "",
      city: importerDataFromQuote.city || clientData.billingCity || clientData.city || "",
      postalCode: importerDataFromQuote.postalCode || clientData.billingPostalCode || clientData.postalCode || "",
      country: importerDataFromQuote.country || clientData.billingCountry || clientData.country || "",
      registrationNumber: importerDataFromQuote.registrationNumber || clientData.registrationNumber || "",
      eori: importerDataFromQuote.eori || clientData.eori || "",
      vatNumber: importerDataFromQuote.vatNumber || clientData.vatNumber || clientData.taxId || "",
      phone: importerDataFromQuote.phone || clientData.phone || "",
      email: importerDataFromQuote.email || quote.client.email || clientData.email || "",
    }

    // Informations bancaires
    const bankingInfoFromQuote = quoteAdditionalData.bankingInfo || {}
    const bankingInfo = {
      bankName: bankingInfoFromQuote.bankName || tradingSettings.bankName || "",
      bankAddress: bankingInfoFromQuote.bankAddress || tradingSettings.bankAddress || "",
      iban: bankingInfoFromQuote.iban || tradingSettings.bankIBAN || "",
      swift: bankingInfoFromQuote.swift || tradingSettings.bankSWIFT || "",
      currency: bankingInfoFromQuote.currency || tradingSettings.bankAccountCurrency || quote.currency,
      accountNumber: bankingInfoFromQuote.accountNumber || tradingSettings.bankAccountNumber || "",
      paymentReference: bankingInfoFromQuote.paymentReference || quote.number,
    }

    // Conditions de paiement
    const paymentTerms = quoteAdditionalData.paymentTerms || quote.notes || ""

    // Formatage des dates
    const formatDate = (date: Date | string) => {
      const dateObj = typeof date === "string" ? new Date(date) : date
      return dateObj.toLocaleDateString("fr-FR", { year: "numeric", month: "long", day: "numeric" })
    }

    // Déterminer la langue
    const quoteLanguage = quoteAdditionalData.quoteLanguage || "fr"
    const isBilingual = quoteLanguage === "bilingual"

    // Labels
    const getLabel = (key: string) => {
      const labels: Record<string, { fr: string; en: string }> = {
        quote: { fr: "DEVIS", en: "QUOTE" },
        quoteNumber: { fr: "N° Devis", en: "Quote No." },
        date: { fr: "Date", en: "Date" },
        seller: { fr: "VENDEUR / EXPORTATEUR", en: "SELLER / EXPORTER" },
        buyer: { fr: "ACHETEUR / IMPORTATEUR", en: "BUYER / IMPORTER" },
        shippingInfo: { fr: "INFORMATIONS D'EXPÉDITION", en: "SHIPPING INFORMATION" },
        items: { fr: "ARTICLES", en: "ITEMS" },
        description: { fr: "Description", en: "Description" },
        quantity: { fr: "Qté", en: "Qty" },
        unitPrice: { fr: "Prix unitaire", en: "Unit Price" },
        total: { fr: "Total", en: "Total" },
        subtotal: { fr: "Sous-total", en: "Subtotal" },
        tax: { fr: "Taxe", en: "Tax" },
        totalAmount: { fr: "MONTANT TOTAL", en: "TOTAL AMOUNT" },
        references: { fr: "RÉFÉRENCES", en: "REFERENCES" },
        paymentTerms: { fr: "Conditions de paiement", en: "Payment Terms" },
        bankDetails: { fr: "COORDONNÉES BANCAIRES", en: "BANKING DETAILS" },
        notes: { fr: "Notes", en: "Notes" },
        paymentReference: { fr: "Référence de paiement", en: "Payment Reference" },
        incoterm: { fr: "Incoterm", en: "Incoterm" },
        transportMode: { fr: "Mode de transport", en: "Transport Mode" },
        loadingPort: { fr: "Port de chargement", en: "Loading Port" },
        dischargePort: { fr: "Port de déchargement", en: "Discharge Port" },
        destination: { fr: "Destination", en: "Destination" },
        quoteRef: { fr: "Référence devis", en: "Quote Reference" },
        po: { fr: "Bon de commande", en: "Purchase Order" },
        exportDecl: { fr: "Déclaration d'export", en: "Export Declaration" },
        originCert: { fr: "Certificat d'origine", en: "Origin Certificate" },
        conformityCert: { fr: "Certificat de conformité", en: "Conformity Certificate" },
        exportLicense: { fr: "Licence d'export", en: "Export License" },
        letterOfCredit: { fr: "Lettre de crédit", en: "Letter of Credit" },
        bankName: { fr: "Nom de la banque", en: "Bank Name" },
        location: { fr: "Localisation", en: "Location" },
        accountNumber: { fr: "Numéro de compte", en: "Account Number" },
        currency: { fr: "Devise", en: "Currency" },
      }
      const lang = quoteLanguage === "fr" || quoteLanguage === "bilingual" ? "fr" : "en"
      const label = labels[key]?.[lang] || labels[key]?.en || key
      return isBilingual && labels[key] ? `${labels[key].fr} / ${labels[key].en}` : label
    }

    // Créer le document Word avec le même design que l'impression
    const doc = new Document({
      sections: [{
        properties: {
          page: {
            size: {
              orientation: "portrait",
              width: 11906, // A4 width in twips (21cm)
              height: 16838, // A4 height in twips (29.7cm)
            },
            margin: {
              top: 567, // 1cm
              right: 567, // 1cm
              bottom: 567, // 1cm
              left: 567, // 1cm
            },
          },
        },
        children: [
          // En-tête avec titre à gauche et entreprise à droite
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.NONE },
              bottom: { style: BorderStyle.NONE },
              left: { style: BorderStyle.NONE },
              right: { style: BorderStyle.NONE },
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        text: getLabel("quote"),
                        heading: HeadingLevel.HEADING_1,
                        spacing: { after: 100 },
                      }),
                      new Paragraph({
                        children: [
                          new TextRun({ text: `${getLabel("quoteNumber")}: `, bold: true }),
                          new TextRun({ text: quote.number }),
                        ],
                        spacing: { after: 50 },
                      }),
                      new Paragraph({
                        children: [
                          new TextRun({ text: `${getLabel("date")}: `, bold: true }),
                          new TextRun({ text: formatDate(quote.issueDate) }),
                        ],
                        spacing: { after: 50 },
                      }),
                      ...(quote.validUntil ? [new Paragraph({
                        children: [
                          new TextRun({ text: "Valide jusqu'au: ", bold: true }),
                          new TextRun({ text: formatDate(quote.validUntil) }),
                        ],
                      })] : []),
                    ],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    children: [
                      ...(exportData.companyName ? [new Paragraph({
                        text: exportData.companyName,
                        alignment: AlignmentType.RIGHT,
                        spacing: { after: 50 },
                      })] : []),
                      ...(exportData.address ? [new Paragraph({
                        text: exportData.address,
                        alignment: AlignmentType.RIGHT,
                        spacing: { after: 50 },
                      })] : []),
                      ...(exportData.city && exportData.postalCode ? [new Paragraph({
                        text: `${exportData.postalCode} ${exportData.city}`,
                        alignment: AlignmentType.RIGHT,
                        spacing: { after: 50 },
                      })] : []),
                      ...(exportData.country ? [new Paragraph({
                        text: exportData.country,
                        alignment: AlignmentType.RIGHT,
                      })] : []),
                    ],
                  }),
                ],
              }),
            ],
          }),

          new Paragraph({ spacing: { after: 100 } }),

          // Exportateur et Importateur côte à côte
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 1 },
              bottom: { style: BorderStyle.SINGLE, size: 1 },
              left: { style: BorderStyle.SINGLE, size: 1 },
              right: { style: BorderStyle.SINGLE, size: 1 },
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        text: getLabel("seller"),
                        heading: HeadingLevel.HEADING_2,
                        spacing: { after: 50 },
                      }),
                      ...(exportData.companyName ? [new Paragraph({ text: exportData.companyName, spacing: { after: 30 } })] : []),
                      ...(exportData.address ? [new Paragraph({ text: exportData.address, spacing: { after: 30 } })] : []),
                      ...(exportData.city && exportData.postalCode ? [new Paragraph({ text: `${exportData.postalCode} ${exportData.city}`, spacing: { after: 30 } })] : []),
                      ...(exportData.country ? [new Paragraph({ text: exportData.country, spacing: { after: 30 } })] : []),
                      ...(exportData.registrationNumber ? [new Paragraph({ text: `Reg: ${exportData.registrationNumber}`, spacing: { after: 30 } })] : []),
                      ...(exportData.eori ? [new Paragraph({ text: `EORI: ${exportData.eori}`, spacing: { after: 30 } })] : []),
                      ...(exportData.vatNumber ? [new Paragraph({ text: `VAT: ${exportData.vatNumber}`, spacing: { after: 30 } })] : []),
                      ...(exportData.dubaiLicense ? [new Paragraph({ text: `License: ${exportData.dubaiLicense}`, spacing: { after: 30 } })] : []),
                      ...(exportData.phone ? [new Paragraph({ text: `Tel: ${exportData.phone}`, spacing: { after: 30 } })] : []),
                      ...(exportData.email ? [new Paragraph({ text: `Email: ${exportData.email}` })] : []),
                    ],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        text: getLabel("buyer"),
                        heading: HeadingLevel.HEADING_2,
                        spacing: { after: 50 },
                      }),
                      ...(importerData.companyName ? [new Paragraph({ text: importerData.companyName, spacing: { after: 30 } })] : []),
                      ...(importerData.address ? [new Paragraph({ text: importerData.address, spacing: { after: 30 } })] : []),
                      ...(importerData.city && importerData.postalCode ? [new Paragraph({ text: `${importerData.postalCode} ${importerData.city}`, spacing: { after: 30 } })] : []),
                      ...(importerData.country ? [new Paragraph({ text: importerData.country, spacing: { after: 30 } })] : []),
                      ...(importerData.registrationNumber ? [new Paragraph({ text: `Reg: ${importerData.registrationNumber}`, spacing: { after: 30 } })] : []),
                      ...(importerData.eori ? [new Paragraph({ text: `EORI: ${importerData.eori}`, spacing: { after: 30 } })] : []),
                      ...(importerData.vatNumber ? [new Paragraph({ text: `VAT: ${importerData.vatNumber}`, spacing: { after: 30 } })] : []),
                      ...(importerData.phone ? [new Paragraph({ text: `Tel: ${importerData.phone}`, spacing: { after: 30 } })] : []),
                      ...(importerData.email ? [new Paragraph({ text: `Email: ${importerData.email}` })] : []),
                    ],
                  }),
                ],
              }),
            ],
          }),

          new Paragraph({ spacing: { after: 100 } }),

          // Informations d'expédition (en grille 3 colonnes) - Note: excluant blNumber, blDate, carrierName, containerNumber, expectedShipmentDate, expectedArrivalDate, insuranceValue
          ...(quoteAdditionalData.incoterm || quoteAdditionalData.loadingPort || quoteAdditionalData.dischargePort || quoteAdditionalData.transportMode ? [
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 1 },
                bottom: { style: BorderStyle.SINGLE, size: 1 },
                left: { style: BorderStyle.SINGLE, size: 1 },
                right: { style: BorderStyle.SINGLE, size: 1 },
              },
              rows: [
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: 33.33, type: WidthType.PERCENTAGE },
                      children: [
                        new Paragraph({
                          text: getLabel("shippingInfo"),
                          heading: HeadingLevel.HEADING_2,
                          spacing: { after: 50 },
                        }),
                        ...(quoteAdditionalData.incoterm ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("incoterm")}: `, bold: true }),
                            new TextRun({ text: getIncotermLabel(quoteAdditionalData.incoterm as any) }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(quoteAdditionalData.transportMode ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("transportMode")}: `, bold: true }),
                            new TextRun({ text: quoteAdditionalData.transportMode }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(quoteAdditionalData.loadingPort ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("loadingPort")}: `, bold: true }),
                            new TextRun({ text: quoteAdditionalData.loadingPort }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                      ],
                    }),
                    new TableCell({
                      width: { size: 33.33, type: WidthType.PERCENTAGE },
                      children: [
                        ...(quoteAdditionalData.dischargePort ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("dischargePort")}: `, bold: true }),
                            new TextRun({ text: quoteAdditionalData.dischargePort }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(quoteAdditionalData.destinationCountry ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("destination")}: `, bold: true }),
                            new TextRun({ text: quoteAdditionalData.destinationCountry }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                      ],
                    }),
                    new TableCell({
                      width: { size: 33.33, type: WidthType.PERCENTAGE },
                      children: [],
                    }),
                  ],
                }),
              ],
            }),
            new Paragraph({ spacing: { after: 100 } }),
          ] : []),

          // Tableau des articles
          ...(items.length > 0 ? [
            new Paragraph({
              text: getLabel("items"),
              heading: HeadingLevel.HEADING_2,
              spacing: { after: 50 },
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 1 },
                bottom: { style: BorderStyle.SINGLE, size: 1 },
                left: { style: BorderStyle.SINGLE, size: 1 },
                right: { style: BorderStyle.SINGLE, size: 1 },
                insideHorizontal: { style: BorderStyle.SINGLE, size: 1 },
                insideVertical: { style: BorderStyle.SINGLE, size: 1 },
              },
              rows: [
                // En-tête
                new TableRow({
                  children: [
                    new TableCell({
                      children: [new Paragraph({ text: getLabel("description") })],
                      shading: { fill: "E5E7EB", type: ShadingType.SOLID },
                    }),
                    new TableCell({
                      children: [new Paragraph({ text: getLabel("quantity"), alignment: AlignmentType.CENTER })],
                      shading: { fill: "E5E7EB", type: ShadingType.SOLID },
                    }),
                    new TableCell({
                      children: [new Paragraph({ text: getLabel("unitPrice"), alignment: AlignmentType.RIGHT })],
                      shading: { fill: "E5E7EB", type: ShadingType.SOLID },
                    }),
                    new TableCell({
                      children: [new Paragraph({ text: getLabel("total"), alignment: AlignmentType.RIGHT })],
                      shading: { fill: "E5E7EB", type: ShadingType.SOLID },
                    }),
                  ],
                }),
                // Articles
                ...items.map((item: any) => {
                  const quantity = Number(item.quantity) || 1
                  const unitPrice = Number(item.unitPrice) || 0
                  const total = Number(item.total) || (quantity * unitPrice)
                  
                  const descriptionLines = [
                    item.description || "Article",
                    ...(item.vin ? [`VIN: ${item.vin}`] : []),
                    ...(item.chassisNumber ? [`Chassis: ${item.chassisNumber}`] : []),
                    ...(item.registrationNumber ? [`Reg: ${item.registrationNumber}`] : []),
                    ...(item.mileage ? [`Mileage: ${Number(item.mileage).toLocaleString()} km`] : []),
                    ...(item.weight ? [`Weight: ${Number(item.weight)} kg`] : []),
                    ...(item.hsCode ? [`HS Code: ${item.hsCode}`] : []),
                    ...(item.countryOfOrigin ? [`Origin: ${item.countryOfOrigin}`] : []),
                    ...(item.originCertificate ? [`Origin Cert: ${item.originCertificate}`] : []),
                    ...(item.conformityCertificate ? [`Conformity Cert: ${item.conformityCertificate}`] : []),
                    ...(item.nonGageCertificate ? [`Non-Gage Cert: ${item.nonGageCertificate}`] : []),
                  ]
                  
                  return new TableRow({
                    children: [
                      new TableCell({
                        children: descriptionLines.map((line, idx) => 
                          new Paragraph({
                            text: line,
                            spacing: { after: idx < descriptionLines.length - 1 ? 30 : 0 },
                          })
                        ),
                      }),
                      new TableCell({
                        children: [new Paragraph({ text: quantity.toString(), alignment: AlignmentType.CENTER })],
                      }),
                      new TableCell({
                        children: [new Paragraph({ text: `${unitPrice.toFixed(2)} ${quote.currency}`, alignment: AlignmentType.RIGHT })],
                      }),
                      new TableCell({
                        children: [new Paragraph({ text: `${total.toFixed(2)} ${quote.currency}`, alignment: AlignmentType.RIGHT })],
                      }),
                    ],
                  })
                }),
                // Sous-total
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph({ text: "" })] }),
                    new TableCell({ children: [new Paragraph({ text: "" })] }),
                    new TableCell({
                      children: [new Paragraph({ text: `${getLabel("subtotal")}:`, alignment: AlignmentType.RIGHT })],
                    }),
                    new TableCell({
                      children: [new Paragraph({ text: `${Number(quote.amount).toFixed(2)} ${quote.currency}`, alignment: AlignmentType.RIGHT })],
                    }),
                  ],
                }),
                // TVA si applicable
                ...(quote.taxAmount && Number(quote.taxAmount) > 0 ? [
                  new TableRow({
                    children: [
                      new TableCell({ children: [new Paragraph({ text: "" })] }),
                      new TableCell({ children: [new Paragraph({ text: "" })] }),
                      new TableCell({
                        children: [new Paragraph({ text: `${getLabel("tax")} (${Number(quote.taxRate) || 0}%):`, alignment: AlignmentType.RIGHT })],
                      }),
                      new TableCell({
                        children: [new Paragraph({ text: `${Number(quote.taxAmount).toFixed(2)} ${quote.currency}`, alignment: AlignmentType.RIGHT })],
                      }),
                    ],
                  }),
                ] : []),
                // Total
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph({ text: "" })] }),
                    new TableCell({ children: [new Paragraph({ text: "" })] }),
                    new TableCell({
                      children: [new Paragraph({
                        children: [new TextRun({ text: `${getLabel("totalAmount")}:`, bold: true })],
                        alignment: AlignmentType.RIGHT,
                      })],
                      shading: { fill: "D1D5DB", type: ShadingType.SOLID },
                    }),
                    new TableCell({
                      children: [new Paragraph({
                        children: [new TextRun({ text: `${Number(quote.totalAmount).toFixed(2)} ${quote.currency}`, bold: true })],
                        alignment: AlignmentType.RIGHT,
                      })],
                      shading: { fill: "D1D5DB", type: ShadingType.SOLID },
                    }),
                  ],
                }),
              ],
            }),
            new Paragraph({ spacing: { after: 100 } }),
          ] : []),

          // Références et documents (en grille 3 colonnes) - Note: utilisant quoteReferenceNumber au lieu de proformaInvoiceNumber
          ...(quoteAdditionalData.quoteReferenceNumber || quoteAdditionalData.purchaseOrderNumber || quoteAdditionalData.exportDeclarationNumber || quoteAdditionalData.originCertificateNumber || quoteAdditionalData.conformityCertificateNumber || quoteAdditionalData.exportLicenseNumber || quoteAdditionalData.letterOfCreditNumber ? [
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 1 },
                bottom: { style: BorderStyle.SINGLE, size: 1 },
                left: { style: BorderStyle.SINGLE, size: 1 },
                right: { style: BorderStyle.SINGLE, size: 1 },
              },
              rows: [
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: 33.33, type: WidthType.PERCENTAGE },
                      children: [
                        new Paragraph({
                          text: getLabel("references"),
                          heading: HeadingLevel.HEADING_2,
                          spacing: { after: 50 },
                        }),
                        ...(quoteAdditionalData.quoteReferenceNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("quoteRef")}: `, bold: true }),
                            new TextRun({ text: quoteAdditionalData.quoteReferenceNumber }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(quoteAdditionalData.purchaseOrderNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("po")}: `, bold: true }),
                            new TextRun({ text: quoteAdditionalData.purchaseOrderNumber }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                      ],
                    }),
                    new TableCell({
                      width: { size: 33.33, type: WidthType.PERCENTAGE },
                      children: [
                        ...(quoteAdditionalData.exportDeclarationNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("exportDecl")}: `, bold: true }),
                            new TextRun({ text: quoteAdditionalData.exportDeclarationNumber }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(quoteAdditionalData.originCertificateNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("originCert")}: `, bold: true }),
                            new TextRun({ text: quoteAdditionalData.originCertificateNumber }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(quoteAdditionalData.conformityCertificateNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("conformityCert")}: `, bold: true }),
                            new TextRun({ text: quoteAdditionalData.conformityCertificateNumber }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                      ],
                    }),
                    new TableCell({
                      width: { size: 33.33, type: WidthType.PERCENTAGE },
                      children: [
                        ...(quoteAdditionalData.exportLicenseNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("exportLicense")}: `, bold: true }),
                            new TextRun({ text: quoteAdditionalData.exportLicenseNumber }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(quoteAdditionalData.letterOfCreditNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("letterOfCredit")}: `, bold: true }),
                            new TextRun({ text: quoteAdditionalData.letterOfCreditNumber }),
                          ],
                        })] : []),
                      ],
                    }),
                  ],
                }),
              ],
            }),
            new Paragraph({ spacing: { after: 100 } }),
          ] : []),

          // Conditions de paiement et informations bancaires côte à côte
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 1 },
              bottom: { style: BorderStyle.SINGLE, size: 1 },
              left: { style: BorderStyle.SINGLE, size: 1 },
              right: { style: BorderStyle.SINGLE, size: 1 },
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    children: paymentTerms ? [
                      new Paragraph({
                        text: getLabel("paymentTerms"),
                        heading: HeadingLevel.HEADING_2,
                        spacing: { after: 50 },
                      }),
                      new Paragraph({ text: paymentTerms }),
                    ] : [new Paragraph({ text: "" })],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    children: (bankingInfo.bankName || bankingInfo.iban) ? [
                      new Paragraph({
                        text: getLabel("bankDetails"),
                        heading: HeadingLevel.HEADING_2,
                        spacing: { after: 50 },
                      }),
                      ...(bankingInfo.bankName ? [new Paragraph({
                        children: [
                          new TextRun({ text: `${getLabel("bankName")}: `, bold: true }),
                          new TextRun({ text: bankingInfo.bankName }),
                        ],
                        spacing: { after: 30 },
                      })] : []),
                      ...(bankingInfo.bankAddress ? [new Paragraph({
                        children: [
                          new TextRun({ text: `${getLabel("location")}: `, bold: true }),
                          new TextRun({ text: bankingInfo.bankAddress }),
                        ],
                        spacing: { after: 30 },
                      })] : []),
                      ...(bankingInfo.iban ? [new Paragraph({
                        children: [
                          new TextRun({ text: `IBAN: `, bold: true }),
                          new TextRun({ text: bankingInfo.iban }),
                        ],
                        spacing: { after: 30 },
                      })] : []),
                      ...(bankingInfo.swift ? [new Paragraph({
                        children: [
                          new TextRun({ text: `SWIFT/BIC: `, bold: true }),
                          new TextRun({ text: bankingInfo.swift }),
                        ],
                        spacing: { after: 30 },
                      })] : []),
                      ...(bankingInfo.accountNumber ? [new Paragraph({
                        children: [
                          new TextRun({ text: `${getLabel("accountNumber")}: `, bold: true }),
                          new TextRun({ text: bankingInfo.accountNumber }),
                        ],
                        spacing: { after: 30 },
                      })] : []),
                      ...(bankingInfo.currency ? [new Paragraph({
                        children: [
                          new TextRun({ text: `${getLabel("currency")}: `, bold: true }),
                          new TextRun({ text: bankingInfo.currency }),
                        ],
                      })] : []),
                    ] : [new Paragraph({ text: "" })],
                  }),
                ],
              }),
            ],
          }),

          new Paragraph({ spacing: { after: 100 } }),

          // Notes et Référence de paiement côte à côte
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 1 },
              bottom: { style: BorderStyle.SINGLE, size: 1 },
              left: { style: BorderStyle.SINGLE, size: 1 },
              right: { style: BorderStyle.SINGLE, size: 1 },
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    children: quote.notes ? [
                      new Paragraph({
                        text: getLabel("notes"),
                        heading: HeadingLevel.HEADING_2,
                        spacing: { after: 50 },
                      }),
                      new Paragraph({ text: quote.notes }),
                    ] : [new Paragraph({ text: "" })],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({ text: `${getLabel("paymentReference")}: `, bold: true }),
                          new TextRun({ text: bankingInfo.paymentReference || quote.number }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),

          new Paragraph({ spacing: { after: 100 } }),

          // Pied de page
          new Paragraph({
            children: [
              ...(exportData.companyName ? [new TextRun({ text: exportData.companyName, bold: true }), new TextRun({ text: " - " })] : []),
              ...(exportData.address ? [new TextRun({ text: exportData.address })] : []),
              ...(exportData.city && exportData.postalCode ? [new TextRun({ text: `, ${exportData.postalCode} ${exportData.city}` })] : []),
              ...(exportData.country ? [new TextRun({ text: `, ${exportData.country}` })] : []),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 50 },
          }),
          new Paragraph({
            children: [
              ...(exportData.phone ? [new TextRun({ text: `Tel: ${exportData.phone}` })] : []),
              ...(exportData.email ? [new TextRun({ text: exportData.phone ? " | " : "" }), new TextRun({ text: `Email: ${exportData.email}` })] : []),
              ...(exportData.website ? [new TextRun({ text: " | " }), new TextRun({ text: `Web: ${exportData.website}` })] : []),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 50 },
          }),
          new Paragraph({
            children: [
              ...(exportData.registrationNumber ? [new TextRun({ text: `Reg. No: ${exportData.registrationNumber}` })] : []),
              ...(exportData.dubaiLicense ? [new TextRun({ text: exportData.registrationNumber ? " | " : "" }), new TextRun({ text: `License: ${exportData.dubaiLicense}` })] : []),
              ...(exportData.eori ? [new TextRun({ text: " | " }), new TextRun({ text: `EORI: ${exportData.eori}` })] : []),
              ...(exportData.vatNumber ? [new TextRun({ text: " | " }), new TextRun({ text: `VAT: ${exportData.vatNumber}` })] : []),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 0 },
          }),
        ],
      }],
    })

    // Générer le buffer du document
    let buffer: Buffer
    try {
      buffer = await Packer.toBuffer(doc)
    } catch (packError: any) {
      console.error("Error packing document:", packError)
      throw new Error(`Erreur lors de la génération du document: ${packError.message}`)
    }

    // Retourner le fichier
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="Devis-${quote.number}.docx"`,
        "Content-Length": buffer.length.toString(),
      },
    })
  } catch (error: any) {
    console.error("Error exporting quote to Word:", error)
    console.error("Error stack:", error.stack)
    return NextResponse.json(
      { 
        error: error.message || "Erreur lors de l'export en Word",
        details: process.env.NODE_ENV === "development" ? error.stack : undefined
      },
      { 
        status: 500,
        headers: {
          "Content-Type": "application/json",
        },
      }
    )
  }
}
