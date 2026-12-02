import { resolveExportCompanyName } from "@/lib/brand"
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { getOrCreateSettings } from "@/app/actions/settings"
import { BusinessUnit } from "@prisma/client"
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, HeadingLevel, BorderStyle } from "docx"
import { getIncotermLabel } from "@/lib/incoterms"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:facturation:read")

    const proforma = await prisma.proforma.findUnique({
      where: { id },
      include: {
        client: { select: { id: true, name: true, email: true, clientData: true } },
        partner: { select: { id: true, name: true, type: true } },
      },
    })

    if (!proforma) {
      return NextResponse.json({ error: "Proforma introuvable" }, { status: 404 })
    }

    // Extraire les données du champ JSON items
    const itemsData = (proforma.items as any) || {}
    const items = Array.isArray(itemsData.items) ? itemsData.items : []
    const exportDataFromItems = itemsData.exportData || {}
    
    // Charger les settings Trading
    const { settings } = await getOrCreateSettings(BusinessUnit.TRADING)
    const tradingSettings = (settings.data as any) || {}

    // Données exportateur
    const exporterData = exportDataFromItems.exporterData || {}
    const exportData = {
      companyName: exporterData.companyName || resolveExportCompanyName(tradingSettings.exportCompanyName),
      address: exporterData.address || tradingSettings.exportAddress || "",
      city: exporterData.city || tradingSettings.exportCity || "",
      postalCode: exporterData.postalCode || tradingSettings.exportPostalCode || "",
      country: exporterData.country || tradingSettings.exportCountry || "",
      registrationNumber: exporterData.registrationNumber || tradingSettings.exportRegistrationNumber || "",
      eori: exporterData.eori || tradingSettings.exportEORI || "",
      vatNumber: exporterData.vatNumber || tradingSettings.exportVATNumber || "",
      dubaiLicense: exporterData.dubaiLicense || tradingSettings.exportDubaiLicense || "",
      phone: exporterData.phone || tradingSettings.exportPhone || "",
      email: exporterData.email || tradingSettings.exportEmail || "",
      website: exporterData.website || tradingSettings.exportWebsite || "",
    }

    // Données importateur
    const importerDataFromExport = exportDataFromItems.importerData || {}
    const clientData = (proforma.client.clientData as any) || {}
    const importerData = {
      companyName: importerDataFromExport.companyName || clientData.companyName || proforma.client.name || "",
      address: importerDataFromExport.address || clientData.billingAddress || clientData.address || "",
      city: importerDataFromExport.city || clientData.billingCity || clientData.city || "",
      postalCode: importerDataFromExport.postalCode || clientData.billingPostalCode || clientData.postalCode || "",
      country: importerDataFromExport.country || clientData.billingCountry || clientData.country || "",
      registrationNumber: importerDataFromExport.registrationNumber || clientData.registrationNumber || "",
      eori: importerDataFromExport.eori || clientData.eori || "",
      vatNumber: importerDataFromExport.vatNumber || clientData.vatNumber || clientData.taxId || "",
      phone: importerDataFromExport.phone || clientData.phone || "",
      email: importerDataFromExport.email || proforma.client.email || clientData.email || "",
    }

    // Informations bancaires
    const bankingInfoFromExport = exportDataFromItems.bankingInfo || {}
    const bankingInfo = {
      bankName: bankingInfoFromExport.bankName || tradingSettings.bankName || "",
      bankAddress: bankingInfoFromExport.bankAddress || tradingSettings.bankAddress || "",
      iban: bankingInfoFromExport.iban || tradingSettings.bankIBAN || "",
      swift: bankingInfoFromExport.swift || tradingSettings.bankSWIFT || "",
      currency: bankingInfoFromExport.currency || tradingSettings.bankAccountCurrency || proforma.currency,
      accountNumber: bankingInfoFromExport.accountNumber || tradingSettings.bankAccountNumber || "",
      paymentReference: bankingInfoFromExport.paymentReference || proforma.number,
    }

    // Conditions de paiement
    const paymentTerms = exportDataFromItems.paymentTerms || ""

    // Formatage des dates
    const formatDate = (date: Date | string) => {
      const dateObj = typeof date === "string" ? new Date(date) : date
      return dateObj.toLocaleDateString("fr-FR", { year: "numeric", month: "long", day: "numeric" })
    }

    const formatDateShort = (date: Date | string) => {
      const dateObj = typeof date === "string" ? new Date(date) : date
      return dateObj.toLocaleDateString("fr-FR", { year: "numeric", month: "short", day: "numeric" })
    }

    // Déterminer la langue
    const proformaLanguage = exportDataFromItems.proformaLanguage || "fr"
    const isBilingual = proformaLanguage === "bilingual"

    // Labels
    const getLabel = (key: string) => {
      const labels: Record<string, { fr: string; en: string }> = {
        proforma: { fr: "PROFORMA", en: "PROFORMA INVOICE" },
        proformaNumber: { fr: "N° Proforma", en: "Proforma No." },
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
        blNumber: { fr: "N° B/L", en: "B/L Number" },
        blDate: { fr: "Date B/L", en: "B/L Date" },
        carrier: { fr: "Transporteur", en: "Carrier" },
        container: { fr: "Conteneur", en: "Container" },
        shipmentDate: { fr: "Expédition prévue", en: "Expected Shipment" },
        arrivalDate: { fr: "Arrivée prévue", en: "Expected Arrival" },
        insurance: { fr: "Valeur d'assurance", en: "Insurance Value" },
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
      const lang = proformaLanguage === "fr" || proformaLanguage === "bilingual" ? "fr" : "en"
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
                        text: getLabel("proforma"),
                        heading: HeadingLevel.HEADING_1,
                        spacing: { after: 100 },
                      }),
                      new Paragraph({
                        children: [
                          new TextRun({ text: `${getLabel("proformaNumber")}: `, bold: true }),
                          new TextRun({ text: proforma.number }),
                        ],
                        spacing: { after: 50 },
                      }),
                      new Paragraph({
                        children: [
                          new TextRun({ text: `${getLabel("date")}: `, bold: true }),
                          new TextRun({ text: formatDate(proforma.issueDate) }),
                        ],
                      }),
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

          // Informations d'expédition (en grille 3 colonnes)
          ...(exportDataFromItems.incoterm || exportDataFromItems.loadingPort || exportDataFromItems.dischargePort || exportDataFromItems.transportMode ? [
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
                        ...(exportDataFromItems.incoterm ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("incoterm")}: `, bold: true }),
                            new TextRun({ text: getIncotermLabel(exportDataFromItems.incoterm as any) }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(exportDataFromItems.transportMode ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("transportMode")}: `, bold: true }),
                            new TextRun({ text: exportDataFromItems.transportMode }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(exportDataFromItems.loadingPort ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("loadingPort")}: `, bold: true }),
                            new TextRun({ text: exportDataFromItems.loadingPort }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                      ],
                    }),
                    new TableCell({
                      width: { size: 33.33, type: WidthType.PERCENTAGE },
                      children: [
                        ...(exportDataFromItems.dischargePort ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("dischargePort")}: `, bold: true }),
                            new TextRun({ text: exportDataFromItems.dischargePort }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(exportDataFromItems.destinationCountry ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("destination")}: `, bold: true }),
                            new TextRun({ text: exportDataFromItems.destinationCountry }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(exportDataFromItems.blNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("blNumber")}: `, bold: true }),
                            new TextRun({ text: exportDataFromItems.blNumber }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(exportDataFromItems.blDate ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("blDate")}: `, bold: true }),
                            new TextRun({ text: formatDateShort(exportDataFromItems.blDate) }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                      ],
                    }),
                    new TableCell({
                      width: { size: 33.33, type: WidthType.PERCENTAGE },
                      children: [
                        ...(exportDataFromItems.carrierName ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("carrier")}: `, bold: true }),
                            new TextRun({ text: exportDataFromItems.carrierName }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(exportDataFromItems.containerNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("container")}: `, bold: true }),
                            new TextRun({ text: exportDataFromItems.containerNumber }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(exportDataFromItems.expectedShipmentDate ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("shipmentDate")}: `, bold: true }),
                            new TextRun({ text: formatDateShort(exportDataFromItems.expectedShipmentDate) }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(exportDataFromItems.expectedArrivalDate ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("arrivalDate")}: `, bold: true }),
                            new TextRun({ text: formatDateShort(exportDataFromItems.expectedArrivalDate) }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(exportDataFromItems.insuranceValue != null && Number(exportDataFromItems.insuranceValue) > 0 ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("insurance")}: `, bold: true }),
                            new TextRun({ text: `${Number(exportDataFromItems.insuranceValue).toFixed(2)} ${proforma.currency}` }),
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
                      shading: { fill: "E5E7EB" },
                    }),
                    new TableCell({
                      children: [new Paragraph({ text: getLabel("quantity"), alignment: AlignmentType.CENTER })],
                      shading: { fill: "E5E7EB" },
                    }),
                    new TableCell({
                      children: [new Paragraph({ text: getLabel("unitPrice"), alignment: AlignmentType.RIGHT })],
                      shading: { fill: "E5E7EB" },
                    }),
                    new TableCell({
                      children: [new Paragraph({ text: getLabel("total"), alignment: AlignmentType.RIGHT })],
                      shading: { fill: "E5E7EB" },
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
                        children: [new Paragraph({ text: `${unitPrice.toFixed(2)} ${proforma.currency}`, alignment: AlignmentType.RIGHT })],
                      }),
                      new TableCell({
                        children: [new Paragraph({ text: `${total.toFixed(2)} ${proforma.currency}`, alignment: AlignmentType.RIGHT })],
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
                      children: [new Paragraph({ text: `${Number(proforma.amount).toFixed(2)} ${proforma.currency}`, alignment: AlignmentType.RIGHT })],
                    }),
                  ],
                }),
                // TVA si applicable
                ...(proforma.taxAmount && Number(proforma.taxAmount) > 0 ? [
                  new TableRow({
                    children: [
                      new TableCell({ children: [new Paragraph({ text: "" })] }),
                      new TableCell({ children: [new Paragraph({ text: "" })] }),
                      new TableCell({
                        children: [new Paragraph({ text: `${getLabel("tax")} (${Number(proforma.taxRate) || 0}%):`, alignment: AlignmentType.RIGHT })],
                      }),
                      new TableCell({
                        children: [new Paragraph({ text: `${Number(proforma.taxAmount).toFixed(2)} ${proforma.currency}`, alignment: AlignmentType.RIGHT })],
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
                      shading: { fill: "D1D5DB" },
                    }),
                    new TableCell({
                      children: [new Paragraph({
                        children: [new TextRun({ text: `${Number(proforma.totalAmount).toFixed(2)} ${proforma.currency}`, bold: true })],
                        alignment: AlignmentType.RIGHT,
                      })],
                      shading: { fill: "D1D5DB" },
                    }),
                  ],
                }),
              ],
            }),
            new Paragraph({ spacing: { after: 100 } }),
          ] : []),

          // Références et documents (en grille 3 colonnes)
          ...(exportDataFromItems.proformaInvoiceNumber || exportDataFromItems.purchaseOrderNumber || exportDataFromItems.exportDeclarationNumber || exportDataFromItems.originCertificateNumber || exportDataFromItems.conformityCertificateNumber || exportDataFromItems.exportLicenseNumber || exportDataFromItems.letterOfCreditNumber ? [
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
                        ...(exportDataFromItems.proformaInvoiceNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("proforma")}: `, bold: true }),
                            new TextRun({ text: exportDataFromItems.proformaInvoiceNumber }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(exportDataFromItems.purchaseOrderNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("po")}: `, bold: true }),
                            new TextRun({ text: exportDataFromItems.purchaseOrderNumber }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                      ],
                    }),
                    new TableCell({
                      width: { size: 33.33, type: WidthType.PERCENTAGE },
                      children: [
                        ...(exportDataFromItems.exportDeclarationNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("exportDecl")}: `, bold: true }),
                            new TextRun({ text: exportDataFromItems.exportDeclarationNumber }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(exportDataFromItems.originCertificateNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("originCert")}: `, bold: true }),
                            new TextRun({ text: exportDataFromItems.originCertificateNumber }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(exportDataFromItems.conformityCertificateNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("conformityCert")}: `, bold: true }),
                            new TextRun({ text: exportDataFromItems.conformityCertificateNumber }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                      ],
                    }),
                    new TableCell({
                      width: { size: 33.33, type: WidthType.PERCENTAGE },
                      children: [
                        ...(exportDataFromItems.exportLicenseNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("exportLicense")}: `, bold: true }),
                            new TextRun({ text: exportDataFromItems.exportLicenseNumber }),
                          ],
                          spacing: { after: 30 },
                        })] : []),
                        ...(exportDataFromItems.letterOfCreditNumber ? [new Paragraph({
                          children: [
                            new TextRun({ text: `${getLabel("letterOfCredit")}: `, bold: true }),
                            new TextRun({ text: exportDataFromItems.letterOfCreditNumber }),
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
                    children: proforma.notes ? [
                      new Paragraph({
                        text: getLabel("notes"),
                        heading: HeadingLevel.HEADING_2,
                        spacing: { after: 50 },
                      }),
                      new Paragraph({ text: proforma.notes }),
                    ] : [new Paragraph({ text: "" })],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({ text: `${getLabel("paymentReference")}: `, bold: true }),
                          new TextRun({ text: bankingInfo.paymentReference || proforma.number }),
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
        "Content-Disposition": `attachment; filename="Proforma-${proforma.number}.docx"`,
        "Content-Length": buffer.length.toString(),
      },
    })
  } catch (error: any) {
    console.error("Error exporting proforma to Word:", error)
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
