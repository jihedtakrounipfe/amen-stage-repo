"use client"

import { useState } from "react"
import { ExpenseCategory } from "@prisma/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select } from "@/components/ui/select"
import { Card } from "@/components/ui/card"

interface Partner {
  id: string
  name: string
  type: string
}

interface Sale {
  id: string
  saleNumber: string
  client: {
    id: string
    name: string | null
    email: string
  }
}

interface Dossier {
  id: string
}

interface ExpenseFormProps {
  partners: Partner[]
  sales: Sale[]
  dossiers: Dossier[]
  initialData?: any
}

const categoryOptions = [
  { value: ExpenseCategory.TRANSPORT, label: "Transport" },
  { value: ExpenseCategory.SUPPLIER, label: "Fournisseur" },
  { value: ExpenseCategory.ADMINISTRATIVE, label: "Administratif" },
  { value: ExpenseCategory.TAXES, label: "Taxes" },
  { value: ExpenseCategory.RENT, label: "Loyer" },
  { value: ExpenseCategory.UTILITIES, label: "Services" },
  { value: ExpenseCategory.MARKETING, label: "Marketing" },
  { value: ExpenseCategory.MAINTENANCE, label: "Maintenance" },
  { value: ExpenseCategory.OTHER, label: "Autre" },
]

export function ExpenseForm({ partners, sales, dossiers, initialData }: ExpenseFormProps) {
  const [category, setCategory] = useState<ExpenseCategory>(initialData?.category || ExpenseCategory.OTHER)
  const [amount, setAmount] = useState<string>(initialData?.amount?.toString() || "")
  const [currency, setCurrency] = useState<string>(initialData?.currency || "TND")
  const [expenseDate, setExpenseDate] = useState<string>(
    initialData?.expenseDate 
      ? new Date(initialData.expenseDate).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0]
  )
  const [description, setDescription] = useState<string>(initialData?.description || "")
  const [supplierId, setSupplierId] = useState<string>(initialData?.supplierId || "")
  const [saleId, setSaleId] = useState<string>(initialData?.saleId || "")
  const [dossierId, setDossierId] = useState<string>(initialData?.dossierId || "")
  const [notes, setNotes] = useState<string>(initialData?.notes || "")
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [receiptFileName, setReceiptFileName] = useState<string>(initialData?.receiptDocument?.name || "")

  return (
    <Card className="p-6 space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Catégorie */}
        <div className="space-y-2">
          <Label htmlFor="category">Catégorie *</Label>
          <select
            id="category"
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            required
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          >
            {categoryOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Date */}
        <div className="space-y-2">
          <Label htmlFor="expenseDate">Date de dépense *</Label>
          <Input
            id="expenseDate"
            name="expenseDate"
            type="date"
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            required
          />
        </div>

        {/* Montant */}
        <div className="space-y-2">
          <Label htmlFor="amount">Montant *</Label>
          <Input
            id="amount"
            name="amount"
            type="number"
            step="0.01"
            min="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            placeholder="0.00"
          />
        </div>

        {/* Devise */}
        <div className="space-y-2">
          <Label htmlFor="currency">Devise</Label>
          <select
            id="currency"
            name="currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          >
            <option value="TND">TND</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="AED">AED</option>
            <option value="MAD">MAD</option>
          </select>
        </div>

        {/* Fournisseur */}
        <div className="space-y-2">
          <Label htmlFor="supplierId">Fournisseur</Label>
          <select
            id="supplierId"
            name="supplierId"
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          >
            <option value="">Aucun</option>
            {partners.map((partner) => (
              <option key={partner.id} value={partner.id}>
                {partner.name}
              </option>
            ))}
          </select>
        </div>

        {/* Vente liée */}
        <div className="space-y-2">
          <Label htmlFor="saleId">
            Vente liée (optionnel)
            <span className="text-xs text-slate-500 dark:text-slate-400 block font-normal mt-1">
              Lier cette dépense à une vente Trading spécifique (ex: frais de transport pour une vente)
            </span>
          </Label>
          <select
            id="saleId"
            name="saleId"
            value={saleId}
            onChange={(e) => setSaleId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          >
            <option value="">Aucune</option>
            {sales.map((sale) => (
              <option key={sale.id} value={sale.id}>
                {sale.saleNumber} - {sale.client.name || sale.client.email}
              </option>
            ))}
          </select>
        </div>

        {/* Dossier lié */}
        <div className="space-y-2">
          <Label htmlFor="dossierId">
            Dossier AMEN lié (optionnel)
            <span className="text-xs text-slate-500 dark:text-slate-400 block font-normal mt-1">
              Lier cette dépense à un dossier AMEN (ex: frais administratifs pour un dossier client)
            </span>
          </Label>
          <select
            id="dossierId"
            name="dossierId"
            value={dossierId}
            onChange={(e) => setDossierId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          >
            <option value="">Aucun</option>
            {dossiers.map((dossier) => (
              <option key={dossier.id} value={dossier.id}>
                Dossier {dossier.id.slice(-8)}
              </option>
            ))}
          </select>
        </div>

        {/* Justificatif (fichier) */}
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="receiptFile">Justificatif (optionnel)</Label>
          <Input
            id="receiptFile"
            name="receiptFile"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
            onChange={(e) => {
              const file = e.target.files?.[0] || null
              setReceiptFile(file)
              setReceiptFileName(file?.name || "")
            }}
            className="cursor-pointer"
          />
          {receiptFileName && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Fichier sélectionné : {receiptFileName}
            </p>
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Formats acceptés : PDF, JPG, PNG, DOC, DOCX (max 10 MB)
          </p>
        </div>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <Label htmlFor="description">Description *</Label>
        <Textarea
          id="description"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          rows={3}
          placeholder="Description de la dépense..."
        />
      </div>

      {/* Notes */}
      <div className="space-y-2">
        <Label htmlFor="notes">Notes (optionnel)</Label>
        <Textarea
          id="notes"
          name="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Notes supplémentaires..."
        />
      </div>

      {/* Boutons */}
      <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-700">
        <Button
          type="button"
          variant="outline"
          onClick={() => window.history.back()}
        >
          Annuler
        </Button>
        <Button type="submit">
          Créer la dépense
        </Button>
      </div>
    </Card>
  )
}
