"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { 
  MessageSquare, 
  Search, 
  CreditCard, 
  Truck, 
  FileCheck, 
  Key,
  Info,
  FileText,
  AlertTriangle,
  CheckCircle2
} from "lucide-react"
import { cn } from "@/lib/utils"
import { DossierStep, RegimeType } from "@prisma/client"
import { TimelineEvents } from "./TimelineEvents"

interface DossierTabsProps {
  dossier: any
  fcrData?: any
  sourcingData?: any
  transferData?: any
  transitData?: any
  homologationData?: any
  deliveryData?: any
  timelineEvents?: any[]
  documents?: any[]
}

const tabs = [
  { id: "overview", label: "Vue d'ensemble", icon: Info },
  { id: "fcr", label: "FCR", icon: MessageSquare },
  { id: "sourcing", label: "Sourcing", icon: Search },
  { id: "transfert", label: "Transfert", icon: CreditCard },
  { id: "transit", label: "Transit", icon: Truck },
  { id: "homologation", label: "Homologation", icon: FileCheck },
  { id: "livraison", label: "Livraison", icon: Key },
]

export function DossierTabs({
  dossier,
  fcrData,
  sourcingData,
  transferData,
  transitData,
  homologationData,
  deliveryData,
  timelineEvents = [],
  documents = [],
}: DossierTabsProps) {
  const [activeTab, setActiveTab] = useState("overview")

  const parseJsonData = (data: any) => {
    if (!data) return null
    if (typeof data === 'string') {
      try {
        return JSON.parse(data)
      } catch {
        return null
      }
    }
    return data
  }

  const fcr = parseJsonData(fcrData)
  const sourcing = parseJsonData(sourcingData)
  const transfer = parseJsonData(transferData)
  const transit = parseJsonData(transitData)
  const homologation = parseJsonData(homologationData)
  const delivery = parseJsonData(deliveryData)

  return (
    <div className="space-y-4">
      {/* Tabs Navigation */}
      <div className="border-b border-amen-gray-dark">
        <div className="flex space-x-1 overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
                  isActive
                    ? "border-amen-primary text-amen-primary"
                    : "border-transparent text-amen-text-light hover:text-amen-text-dark hover:border-amen-gray-dark"
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Tab Content */}
      <div className="min-h-[400px]">
        {activeTab === "overview" && (
          <div className="space-y-4">
            <Card className="bg-amen-bg-card border-amen-gray-dark">
              <CardHeader>
                <CardTitle className="text-amen-text-dark">Informations Client</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-amen-text-soft">Nom</label>
                    <div className="text-amen-text-dark font-medium">{dossier.user?.name || "-"}</div>
                  </div>
                  <div>
                    <label className="text-xs text-amen-text-soft">Email</label>
                    <div className="text-amen-text-dark font-medium">{dossier.user?.email || dossier.userId}</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-amen-bg-card border-amen-gray-dark">
              <CardHeader>
                <CardTitle className="text-amen-text-dark">Informations Véhicule</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {dossier.vehicle ? (
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs text-amen-text-soft">Marque & Modèle</label>
                      <div className="text-amen-text-dark font-medium">
                        {dossier.vehicle.brand} {dossier.vehicle.model}
                      </div>
                    </div>
                    <div>
                      <label className="text-xs text-amen-text-soft">Année</label>
                      <div className="text-amen-text-dark font-medium">{dossier.vehicle.year}</div>
                    </div>
                    <div>
                      <label className="text-xs text-amen-text-soft">Type de carburant</label>
                      <div className="text-amen-text-dark font-medium">{dossier.vehicle.fuelType || "-"}</div>
                    </div>
                    <div>
                      <label className="text-xs text-amen-text-soft">Prix</label>
                      <div className="text-amen-text-dark font-medium">
                        {dossier.vehicle.price?.toLocaleString()} {dossier.vehicle.currency || "USD"}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-amen-text-light">Aucun véhicule associé</p>
                )}
              </CardContent>
            </Card>

            <Card className="bg-amen-bg-card border-amen-gray-dark">
              <CardHeader>
                <CardTitle className="text-amen-text-dark">Régime & Statut</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-amen-text-soft">Régime</label>
                    <div className="mt-1">
                      {dossier.regimeType ? (
                        <Badge className={
                          dossier.regimeType === RegimeType.FCR ? "bg-amen-primary/10 text-amen-primary" :
                          dossier.regimeType === RegimeType.ELECTRIC_HYBRID ? "bg-amen-accent/10 text-amen-accent" :
                          dossier.regimeType === RegimeType.FAMILLE ? "bg-amen-primary-light/10 text-amen-primary-light" :
                          "bg-amen-gray-dark/50 text-amen-text-light"
                        }>
                          {dossier.regimeType === RegimeType.ELECTRIC_HYBRID ? "Électrique/Hybride" :
                           dossier.regimeType === RegimeType.FAMILLE ? "Voiture FAMILLE" : dossier.regimeType}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="border-amen-gray-dark">Standard</Badge>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-amen-text-soft">Statut</label>
                    <div className="mt-1">
                      <Badge className="bg-amen-primary/10 text-amen-primary">
                        {dossier.status}
                      </Badge>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "fcr" && (
          <Card className="bg-amen-bg-card border-amen-gray-dark">
            <CardHeader>
              <CardTitle className="text-amen-text-dark">Optimisation FCR</CardTitle>
            </CardHeader>
            <CardContent>
              {fcr ? (
                <div className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs text-amen-text-soft">Éligibilité FCR</label>
                      <div className="mt-1">
                        {fcr.eligible ? (
                          <Badge className="bg-green-100 text-green-700">
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            Éligible
                          </Badge>
                        ) : (
                          <Badge className="bg-red-100 text-red-700">
                            <AlertTriangle className="mr-1 h-3 w-3" />
                            Non éligible
                          </Badge>
                        )}
                      </div>
                    </div>
                    {fcr.economies && (
                      <div>
                        <label className="text-xs text-amen-text-soft">Économies estimées</label>
                        <div className="text-amen-text-dark font-bold text-lg mt-1">
                          {fcr.economies.toLocaleString()} TND
                        </div>
                      </div>
                    )}
                  </div>
                  {fcr.notes && (
                    <div>
                      <label className="text-xs text-amen-text-soft">Notes</label>
                      <div className="mt-1 p-3 bg-amen-bg-soft rounded-lg text-amen-text-light">
                        {fcr.notes}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-amen-text-light">Aucune donnée FCR disponible</p>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === "sourcing" && (
          <Card className="bg-amen-bg-card border-amen-gray-dark">
            <CardHeader>
              <CardTitle className="text-amen-text-dark">Sourcing Élite</CardTitle>
            </CardHeader>
            <CardContent>
              {sourcing ? (
                <div className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    {sourcing.fournisseur && (
                      <div>
                        <label className="text-xs text-amen-text-soft">Fournisseur</label>
                        <div className="text-amen-text-dark font-medium mt-1">{sourcing.fournisseur}</div>
                      </div>
                    )}
                    {sourcing.prix && (
                      <div>
                        <label className="text-xs text-amen-text-soft">Prix négocié</label>
                        <div className="text-amen-text-dark font-medium mt-1">
                          {sourcing.prix.toLocaleString()} {sourcing.devise || "USD"}
                        </div>
                      </div>
                    )}
                  </div>
                  {sourcing.notes && (
                    <div>
                      <label className="text-xs text-amen-text-soft">Notes sourcing</label>
                      <div className="mt-1 p-3 bg-amen-bg-soft rounded-lg text-amen-text-light">
                        {sourcing.notes}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-amen-text-light">Aucune donnée sourcing disponible</p>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === "transfert" && (
          <Card className="bg-amen-bg-card border-amen-gray-dark">
            <CardHeader>
              <CardTitle className="text-amen-text-dark">Transfert Bancaire</CardTitle>
            </CardHeader>
            <CardContent>
              {transfer ? (
                <div className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    {transfer.montant && (
                      <div>
                        <label className="text-xs text-amen-text-soft">Montant</label>
                        <div className="text-amen-text-dark font-medium mt-1">
                          {transfer.montant.toLocaleString()} {transfer.devise || "USD"}
                        </div>
                      </div>
                    )}
                    {transfer.statut && (
                      <div>
                        <label className="text-xs text-amen-text-soft">Statut</label>
                        <div className="mt-1">
                          <Badge className={
                            transfer.statut === "complet" ? "bg-green-100 text-green-700" :
                            transfer.statut === "en_cours" ? "bg-amen-primary/10 text-amen-primary" :
                            "bg-orange-100 text-orange-700"
                          }>
                            {transfer.statut}
                          </Badge>
                        </div>
                      </div>
                    )}
                  </div>
                  {transfer.notes && (
                    <div>
                      <label className="text-xs text-amen-text-soft">Notes</label>
                      <div className="mt-1 p-3 bg-amen-bg-soft rounded-lg text-amen-text-light">
                        {transfer.notes}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-amen-text-light">Aucune donnée transfert disponible</p>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === "transit" && (
          <Card className="bg-amen-bg-card border-amen-gray-dark">
            <CardHeader>
              <CardTitle className="text-amen-text-dark">Transit</CardTitle>
            </CardHeader>
            <CardContent>
              {transit ? (
                <div className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    {dossier.partner && (
                      <div>
                        <label className="text-xs text-amen-text-soft">Partenaire logistique</label>
                        <div className="text-amen-text-dark font-medium mt-1">{dossier.partner.name}</div>
                      </div>
                    )}
                    {transit.dateDepart && (
                      <div>
                        <label className="text-xs text-amen-text-soft">Date de départ</label>
                        <div className="text-amen-text-dark font-medium mt-1">
                          {new Date(transit.dateDepart).toLocaleDateString("fr-FR")}
                        </div>
                      </div>
                    )}
                    {transit.dateArrivee && (
                      <div>
                        <label className="text-xs text-amen-text-soft">Date d&apos;arrivée prévue</label>
                        <div className="text-amen-text-dark font-medium mt-1">
                          {new Date(transit.dateArrivee).toLocaleDateString("fr-FR")}
                        </div>
                      </div>
                    )}
                  </div>
                  {transit.notes && (
                    <div>
                      <label className="text-xs text-amen-text-soft">Notes transit</label>
                      <div className="mt-1 p-3 bg-amen-bg-soft rounded-lg text-amen-text-light">
                        {transit.notes}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-amen-text-light">Aucune donnée transit disponible</p>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === "homologation" && (
          <Card className="bg-amen-bg-card border-amen-gray-dark">
            <CardHeader>
              <CardTitle className="text-amen-text-dark">Homologation</CardTitle>
            </CardHeader>
            <CardContent>
              {homologation ? (
                <div className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    {homologation.statutATI && (
                      <div>
                        <label className="text-xs text-amen-text-soft">Statut ATI</label>
                        <div className="mt-1">
                          <Badge className={
                            homologation.statutATI === "approuve" ? "bg-green-100 text-green-700" :
                            homologation.statutATI === "en_attente" ? "bg-orange-100 text-orange-700" :
                            "bg-red-100 text-red-700"
                          }>
                            {homologation.statutATI}
                          </Badge>
                        </div>
                      </div>
                    )}
                    {homologation.conforme && (
                      <div>
                        <label className="text-xs text-amen-text-soft">Conformité</label>
                        <div className="mt-1">
                          {homologation.conforme ? (
                            <Badge className="bg-green-100 text-green-700">
                              <CheckCircle2 className="mr-1 h-3 w-3" />
                              Conforme
                            </Badge>
                          ) : (
                            <Badge className="bg-red-100 text-red-700">
                              <AlertTriangle className="mr-1 h-3 w-3" />
                              Non conforme
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  {homologation.notes && (
                    <div>
                      <label className="text-xs text-amen-text-soft">Notes homologation</label>
                      <div className="mt-1 p-3 bg-amen-bg-soft rounded-lg text-amen-text-light">
                        {homologation.notes}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-amen-text-light">Aucune donnée homologation disponible</p>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === "livraison" && (
          <Card className="bg-amen-bg-card border-amen-gray-dark">
            <CardHeader>
              <CardTitle className="text-amen-text-dark">Livraison</CardTitle>
            </CardHeader>
            <CardContent>
              {delivery ? (
                <div className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    {delivery.datePrevue && (
                      <div>
                        <label className="text-xs text-amen-text-soft">Date prévue</label>
                        <div className="text-amen-text-dark font-medium mt-1">
                          {new Date(delivery.datePrevue).toLocaleDateString("fr-FR")}
                        </div>
                      </div>
                    )}
                    {delivery.dateEffective && (
                      <div>
                        <label className="text-xs text-amen-text-soft">Date effective</label>
                        <div className="text-amen-text-dark font-medium mt-1">
                          {new Date(delivery.dateEffective).toLocaleDateString("fr-FR")}
                        </div>
                      </div>
                    )}
                  </div>
                  {delivery.notes && (
                    <div>
                      <label className="text-xs text-amen-text-soft">Notes livraison</label>
                      <div className="mt-1 p-3 bg-amen-bg-soft rounded-lg text-amen-text-light">
                        {delivery.notes}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-amen-text-light">Aucune donnée livraison disponible</p>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Timeline */}
      <Card className="bg-amen-bg-card border-amen-gray-dark">
        <CardHeader>
          <CardTitle className="text-amen-text-dark">Timeline des événements</CardTitle>
        </CardHeader>
        <CardContent>
          <TimelineEvents events={timelineEvents} />
        </CardContent>
      </Card>

      {/* Documents */}
      <Card className="bg-amen-bg-card border-amen-gray-dark">
        <CardHeader>
          <CardTitle className="text-amen-text-dark">Documents</CardTitle>
        </CardHeader>
        <CardContent>
          {documents.length > 0 ? (
            <div className="space-y-2">
              {documents.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between rounded-lg border border-amen-gray-dark p-3 hover:bg-amen-bg-soft transition-colors">
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-amen-primary" />
                    <div>
                      <div className="font-medium text-amen-text-dark">{doc.name}</div>
                      <div className="text-xs text-amen-text-light">
                        {doc.type} · {new Date(doc.createdAt).toLocaleDateString("fr-FR")}
                      </div>
                    </div>
                  </div>
                  <a 
                    className="text-sm text-amen-primary hover:text-amen-primary-dark underline" 
                    href={doc.url} 
                    target="_blank" 
                    rel="noreferrer"
                  >
                    Ouvrir
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-amen-text-light">Aucun document.</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}


