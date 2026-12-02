"use client"

import { Download, FileText } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

interface ExportVehicleSpecsButtonProps {
  vehicleId: string
  vehicleData?: any // Vehicle complet avec technicalInfo
}

export function ExportVehicleSpecsButton({ vehicleId, vehicleData }: ExportVehicleSpecsButtonProps) {
  const [isExporting, setIsExporting] = useState(false)

  async function handleExport() {
    setIsExporting(true)
    const toastId = toast.loading("Export en cours...", {
      description: "Génération de la fiche technique",
    })

    try {
      // Créer le contenu de la fiche technique
      const content = generateSpecsContent(vehicleData)
      
      // Créer un blob et télécharger
      const blob = new Blob([content], { type: "text/html;charset=utf-8" })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = `fiche-technique-${vehicleData?.brand}-${vehicleData?.model}-${vehicleData?.year}.html`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      toast.success("Export réussi", {
        id: toastId,
        description: "La fiche technique a été téléchargée",
      })
    } catch (error: any) {
      console.error("Export error:", error)
      toast.error("Erreur lors de l'export", {
        id: toastId,
        description: error?.message || "Une erreur est survenue",
      })
    } finally {
      setIsExporting(false)
    }
  }

  function formatArray(value: any): string {
    if (Array.isArray(value)) {
      return value.map((item: string) => `• ${item}`).join("<br>")
    }
    return value || ""
  }

  function generateSpecsContent(data?: any) {
    if (!data) return ""

    const description = data.description || {}
    const descriptionText = description.fr || description.en || description.ar || ""
    const techInfo = data.technicalInfo || {}
    const isEligibleFCR = techInfo?.eligibleFCR === true
    const isEligibleFamilyProgram = techInfo?.eligibleFamilyProgram === true

    return `
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Fiche Technique - ${data.brand} ${data.model}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      max-width: 1000px;
      margin: 0 auto;
      padding: 40px 20px;
      line-height: 1.6;
      color: #1f2937;
      background: #fff;
    }
    .header {
      text-align: center;
      border-bottom: 3px solid #7c3aed;
      padding-bottom: 30px;
      margin-bottom: 40px;
    }
    .header h1 {
      color: #7c3aed;
      margin: 0;
      font-size: 32px;
      font-weight: 700;
    }
    .header h2 {
      color: #666;
      margin: 10px 0 0 0;
      font-size: 20px;
      font-weight: normal;
    }
    .section {
      margin-bottom: 40px;
      page-break-inside: avoid;
    }
    .section-title {
      font-size: 24px;
      font-weight: 700;
      color: #7c3aed;
      margin-bottom: 20px;
      padding-bottom: 10px;
      border-bottom: 2px solid #e5e7eb;
    }
    .specs-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 20px;
      margin-bottom: 30px;
    }
    .spec-item {
      padding: 15px;
      background: #f9fafb;
      border-radius: 8px;
      border-left: 4px solid #7c3aed;
    }
    .spec-label {
      font-weight: 600;
      color: #7c3aed;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 8px;
    }
    .spec-value {
      font-size: 16px;
      color: #1f2937;
      font-weight: 500;
    }
    .subsection {
      margin-bottom: 30px;
    }
    .subsection-title {
      font-size: 18px;
      font-weight: 600;
      color: #7c3aed;
      margin-bottom: 15px;
      padding: 12px;
      background: #f3f4f6;
      border-radius: 6px;
    }
    .equipment-list {
      padding: 15px;
      background: #f9fafb;
      border-radius: 8px;
      border-left: 4px solid #7c3aed;
      margin-bottom: 15px;
    }
    .equipment-list ul {
      list-style: none;
      padding: 0;
    }
    .equipment-list li {
      padding: 8px 0;
      border-bottom: 1px solid #e5e7eb;
      color: #4b5563;
    }
    .equipment-list li:last-child {
      border-bottom: none;
    }
    .description {
      margin-top: 30px;
      padding: 25px;
      background: #f9fafb;
      border-radius: 8px;
      border-left: 4px solid #7c3aed;
    }
    .description h3 {
      color: #7c3aed;
      margin-top: 0;
      margin-bottom: 15px;
      font-size: 20px;
    }
    .description p {
      color: #4b5563;
      line-height: 1.8;
    }
    .footer {
      margin-top: 50px;
      text-align: center;
      color: #6b7280;
      font-size: 12px;
      border-top: 1px solid #e5e7eb;
      padding-top: 20px;
    }
    .badge {
      display: inline-block;
      padding: 4px 12px;
      background: #10b981;
      color: white;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 600;
      margin-left: 8px;
    }
    @media print {
      body {
        padding: 20px;
      }
      .section {
        page-break-inside: avoid;
      }
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>${data.brand} ${data.model}</h1>
    <h2>Fiche Technique ${data.year}</h2>
  </div>

  <!-- Informations Générales -->
  <div class="section">
    <h2 class="section-title">Informations Générales</h2>
    <div class="specs-grid">
      <div class="spec-item">
        <div class="spec-label">Marque</div>
        <div class="spec-value">${data.brand || "N/A"}</div>
      </div>
      <div class="spec-item">
        <div class="spec-label">Modèle</div>
        <div class="spec-value">${data.model || "N/A"}</div>
      </div>
      <div class="spec-item">
        <div class="spec-label">Année</div>
        <div class="spec-value">${data.year || "N/A"}</div>
      </div>
      ${data.mileage ? `
      <div class="spec-item">
        <div class="spec-label">Kilométrage</div>
        <div class="spec-value">${data.mileage.toLocaleString()} km</div>
      </div>
      ` : ""}
      ${data.color ? `
      <div class="spec-item">
        <div class="spec-label">Couleur</div>
        <div class="spec-value">${data.color}</div>
      </div>
      ` : ""}
      <div class="spec-item">
        <div class="spec-label">Prix</div>
        <div class="spec-value">${data.price?.toLocaleString() || "N/A"} ${data.currency || "USD"}</div>
      </div>
      <div class="spec-item">
        <div class="spec-label">Condition</div>
        <div class="spec-value">${data.condition || "Non spécifiée"}</div>
      </div>
      <div class="spec-item">
        <div class="spec-label">Statut</div>
        <div class="spec-value">${data.status || "N/A"}</div>
      </div>
      ${data.channel ? `
      <div class="spec-item">
        <div class="spec-label">Canal</div>
        <div class="spec-value">${data.channel}</div>
      </div>
      ` : ""}
    </div>
  </div>

  ${(data.fuelType || techInfo?.puissance || techInfo?.couple || techInfo?.cylindree || techInfo?.consommation) ? `
  <!-- Motorisation -->
  <div class="section">
    <h2 class="section-title">Motorisation</h2>
    <div class="specs-grid">
      ${data.fuelType ? `
      <div class="spec-item">
        <div class="spec-label">Type de carburant</div>
        <div class="spec-value">${data.fuelType}</div>
      </div>
      ` : ""}
      ${techInfo?.puissance ? `
      <div class="spec-item">
        <div class="spec-label">Puissance</div>
        <div class="spec-value">${techInfo.puissance}</div>
      </div>
      ` : ""}
      ${techInfo?.couple ? `
      <div class="spec-item">
        <div class="spec-label">Couple</div>
        <div class="spec-value">${techInfo.couple}</div>
      </div>
      ` : ""}
      ${techInfo?.cylindree ? `
      <div class="spec-item">
        <div class="spec-label">Cylindrée</div>
        <div class="spec-value">${techInfo.cylindree}</div>
      </div>
      ` : ""}
      ${techInfo?.consommation ? `
      <div class="spec-item">
        <div class="spec-label">Consommation</div>
        <div class="spec-value">${techInfo.consommation}</div>
      </div>
      ` : ""}
    </div>
  </div>
  ` : ""}

  ${(techInfo?.acceleration || techInfo?.vitesseMax || data.transmission || techInfo?.traction) ? `
  <!-- Performances -->
  <div class="section">
    <h2 class="section-title">Performances</h2>
    <div class="specs-grid">
      ${techInfo?.acceleration ? `
      <div class="spec-item">
        <div class="spec-label">Accélération</div>
        <div class="spec-value">${techInfo.acceleration}</div>
      </div>
      ` : ""}
      ${techInfo?.vitesseMax ? `
      <div class="spec-item">
        <div class="spec-label">Vitesse max</div>
        <div class="spec-value">${techInfo.vitesseMax}</div>
      </div>
      ` : ""}
      ${data.transmission ? `
      <div class="spec-item">
        <div class="spec-label">Transmission</div>
        <div class="spec-value">${data.transmission}</div>
      </div>
      ` : ""}
      ${techInfo?.traction ? `
      <div class="spec-item">
        <div class="spec-label">Traction</div>
        <div class="spec-value">${techInfo.traction}</div>
      </div>
      ` : ""}
    </div>
  </div>
  ` : ""}

  ${(techInfo?.autonomie || techInfo?.autonomieElectrique || techInfo?.autonomieTotale || techInfo?.batterie || techInfo?.chargeRapide) ? `
  <!-- Autonomie & Batterie -->
  <div class="section">
    <h2 class="section-title">Autonomie & Batterie</h2>
    <div class="specs-grid">
      ${techInfo?.autonomie ? `
      <div class="spec-item">
        <div class="spec-label">Autonomie</div>
        <div class="spec-value">${techInfo.autonomie}</div>
      </div>
      ` : ""}
      ${techInfo?.autonomieElectrique ? `
      <div class="spec-item">
        <div class="spec-label">Autonomie électrique</div>
        <div class="spec-value">${techInfo.autonomieElectrique}</div>
      </div>
      ` : ""}
      ${techInfo?.autonomieTotale ? `
      <div class="spec-item">
        <div class="spec-label">Autonomie totale</div>
        <div class="spec-value">${techInfo.autonomieTotale}</div>
      </div>
      ` : ""}
      ${techInfo?.batterie ? `
      <div class="spec-item">
        <div class="spec-label">Capacité batterie</div>
        <div class="spec-value">${techInfo.batterie}</div>
      </div>
      ` : ""}
      ${techInfo?.chargeRapide ? `
      <div class="spec-item">
        <div class="spec-label">Charge rapide</div>
        <div class="spec-value">${techInfo.chargeRapide}</div>
      </div>
      ` : ""}
    </div>
  </div>
  ` : ""}

  ${(techInfo?.longueur || techInfo?.largeur || techInfo?.hauteur || techInfo?.poids) ? `
  <!-- Dimensions -->
  <div class="section">
    <h2 class="section-title">Dimensions</h2>
    <div class="specs-grid">
      ${techInfo?.longueur ? `
      <div class="spec-item">
        <div class="spec-label">Longueur</div>
        <div class="spec-value">${techInfo.longueur}</div>
      </div>
      ` : ""}
      ${techInfo?.largeur ? `
      <div class="spec-item">
        <div class="spec-label">Largeur</div>
        <div class="spec-value">${techInfo.largeur}</div>
      </div>
      ` : ""}
      ${techInfo?.hauteur ? `
      <div class="spec-item">
        <div class="spec-label">Hauteur</div>
        <div class="spec-value">${techInfo.hauteur}</div>
      </div>
      ` : ""}
      ${techInfo?.poids ? `
      <div class="spec-item">
        <div class="spec-label">Poids</div>
        <div class="spec-value">${techInfo.poids}</div>
      </div>
      ` : ""}
    </div>
  </div>
  ` : ""}

  ${(techInfo?.nbPlaces || techInfo?.nbPortes || techInfo?.volumeCoffre) ? `
  <!-- Habitabilité -->
  <div class="section">
    <h2 class="section-title">Habitabilité</h2>
    <div class="specs-grid">
      ${techInfo?.nbPlaces ? `
      <div class="spec-item">
        <div class="spec-label">Places</div>
        <div class="spec-value">${techInfo.nbPlaces}</div>
      </div>
      ` : ""}
      ${techInfo?.nbPortes ? `
      <div class="spec-item">
        <div class="spec-label">Portes</div>
        <div class="spec-value">${techInfo.nbPortes}</div>
      </div>
      ` : ""}
      ${techInfo?.volumeCoffre ? `
      <div class="spec-item">
        <div class="spec-label">Volume coffre</div>
        <div class="spec-value">${techInfo.volumeCoffre}</div>
      </div>
      ` : ""}
    </div>
  </div>
  ` : ""}

  ${(isEligibleFCR || isEligibleFamilyProgram || techInfo?.garantie || techInfo?.normeEmission) ? `
  <!-- Éligibilité & Garantie -->
  <div class="section">
    <h2 class="section-title">Éligibilité & Garantie</h2>
    <div class="specs-grid">
      ${isEligibleFCR ? `
      <div class="spec-item">
        <div class="spec-label">Régime FCR</div>
        <div class="spec-value">Éligible <span class="badge">✓</span></div>
      </div>
      ` : ""}
      ${isEligibleFamilyProgram ? `
      <div class="spec-item">
        <div class="spec-label">Programme Famille</div>
        <div class="spec-value">Éligible <span class="badge">✓</span></div>
      </div>
      ` : ""}
      ${techInfo?.normeEmission ? `
      <div class="spec-item">
        <div class="spec-label">Norme émission</div>
        <div class="spec-value">${techInfo.normeEmission}</div>
      </div>
      ` : ""}
      ${techInfo?.garantie ? `
      <div class="spec-item">
        <div class="spec-label">Garantie</div>
        <div class="spec-value">${techInfo.garantie}</div>
      </div>
      ` : ""}
    </div>
  </div>
  ` : ""}

  ${(techInfo?.infodivertissement || techInfo?.navigation || techInfo?.assistanceConduite || techInfo?.connectivite) ? `
  <!-- Systèmes Embarqués -->
  <div class="section">
    <h2 class="section-title">Systèmes Embarqués & Technologies</h2>
    <div class="specs-grid">
      ${techInfo?.infodivertissement ? `
      <div class="equipment-list">
        <h3 class="subsection-title">Infodivertissement</h3>
        <ul>${Array.isArray(techInfo.infodivertissement) 
          ? techInfo.infodivertissement.map((item: string) => `<li>• ${item}</li>`).join("")
          : `<li>• ${techInfo.infodivertissement}</li>`}
        </ul>
      </div>
      ` : ""}
      ${techInfo?.navigation ? `
      <div class="equipment-list">
        <h3 class="subsection-title">Navigation</h3>
        <ul>${Array.isArray(techInfo.navigation) 
          ? techInfo.navigation.map((item: string) => `<li>• ${item}</li>`).join("")
          : `<li>• ${techInfo.navigation}</li>`}
        </ul>
      </div>
      ` : ""}
      ${techInfo?.assistanceConduite ? `
      <div class="equipment-list">
        <h3 class="subsection-title">Assistance à la Conduite</h3>
        <ul>${Array.isArray(techInfo.assistanceConduite) 
          ? techInfo.assistanceConduite.map((item: string) => `<li>• ${item}</li>`).join("")
          : `<li>• ${techInfo.assistanceConduite}</li>`}
        </ul>
      </div>
      ` : ""}
      ${techInfo?.connectivite ? `
      <div class="equipment-list">
        <h3 class="subsection-title">Connectivité</h3>
        <ul>${Array.isArray(techInfo.connectivite) 
          ? techInfo.connectivite.map((item: string) => `<li>• ${item}</li>`).join("")
          : `<li>• ${techInfo.connectivite}</li>`}
        </ul>
      </div>
      ` : ""}
    </div>
  </div>
  ` : ""}

  ${(techInfo?.securite || techInfo?.confort || techInfo?.interieur || techInfo?.exterieur) ? `
  <!-- Équipements -->
  <div class="section">
    <h2 class="section-title">Équipements</h2>
    <div class="specs-grid">
      ${techInfo?.securite ? `
      <div class="equipment-list">
        <h3 class="subsection-title">Sécurité</h3>
        <ul>${Array.isArray(techInfo.securite) 
          ? techInfo.securite.map((item: string) => `<li>• ${item}</li>`).join("")
          : `<li>• ${techInfo.securite}</li>`}
        </ul>
      </div>
      ` : ""}
      ${techInfo?.confort ? `
      <div class="equipment-list">
        <h3 class="subsection-title">Confort</h3>
        <ul>${Array.isArray(techInfo.confort) 
          ? techInfo.confort.map((item: string) => `<li>• ${item}</li>`).join("")
          : `<li>• ${techInfo.confort}</li>`}
        </ul>
      </div>
      ` : ""}
      ${techInfo?.interieur ? `
      <div class="equipment-list">
        <h3 class="subsection-title">Intérieur</h3>
        <ul>${Array.isArray(techInfo.interieur) 
          ? techInfo.interieur.map((item: string) => `<li>• ${item}</li>`).join("")
          : `<li>• ${techInfo.interieur}</li>`}
        </ul>
      </div>
      ` : ""}
      ${techInfo?.exterieur ? `
      <div class="equipment-list">
        <h3 class="subsection-title">Extérieur</h3>
        <ul>${Array.isArray(techInfo.exterieur) 
          ? techInfo.exterieur.map((item: string) => `<li>• ${item}</li>`).join("")
          : `<li>• ${techInfo.exterieur}</li>`}
        </ul>
      </div>
      ` : ""}
    </div>
  </div>
  ` : ""}

  ${descriptionText ? `
  <!-- Description -->
  <div class="description">
    <h3>Description</h3>
    <p>${descriptionText.replace(/\n/g, "<br>")}</p>
  </div>
  ` : ""}

  <div class="footer">
    <p>Document généré le ${new Date().toLocaleDateString("fr-FR", { 
      year: "numeric", 
      month: "long", 
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    })}</p>
  </div>
</body>
</html>
    `.trim()
  }

  return (
    <button
      type="button"
      className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium border border-purple-300 rounded-lg hover:bg-purple-50 hover:border-purple-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      onClick={handleExport}
      disabled={isExporting}
    >
      {isExporting ? (
        <>
          <FileText className="h-4 w-4 animate-pulse" />
          Export...
        </>
      ) : (
        <>
          <Download className="h-4 w-4" />
          Exporter fiche technique
        </>
      )}
    </button>
  )
}
