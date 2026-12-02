"use client"

import { useState } from "react"
import * as DropdownMenu from "@radix-ui/react-dropdown-menu"
import Link from "next/link"
import { ChevronDown, FileText, Receipt, List, Printer, File } from "lucide-react"
import { convertQuoteToInvoice } from "@/app/actions/quote"
import { convertQuoteToProforma } from "@/app/actions/quote"
import { useRouter } from "next/navigation"

interface ActionsMenuProps {
  quoteId: string
}

export function ActionsMenu({ quoteId }: ActionsMenuProps) {
  const router = useRouter()
  const [isConvertingToInvoice, setIsConvertingToInvoice] = useState(false)
  const [isConvertingToProforma, setIsConvertingToProforma] = useState(false)

  async function handleConvertToInvoice() {
    setIsConvertingToInvoice(true)
    try {
      const res = await convertQuoteToInvoice(quoteId)
      if (res.success) {
        router.push(`/admin/trading/facturation/factures/${(res as any).invoice.id}`)
        router.refresh()
      } else {
        alert(res.error || "Erreur lors de la conversion")
      }
    } catch (error) {
      console.error("Error converting quote to invoice:", error)
      alert("Erreur lors de la conversion")
    } finally {
      setIsConvertingToInvoice(false)
    }
  }

  async function handleConvertToProforma() {
    setIsConvertingToProforma(true)
    try {
      const res = await convertQuoteToProforma(quoteId)
      if (res.success) {
        router.push(`/admin/trading/facturation/proforma/${(res as any).proforma.id}`)
        router.refresh()
      } else {
        alert(res.error || "Erreur lors de la conversion")
      }
    } catch (error) {
      console.error("Error converting quote to proforma:", error)
      alert("Erreur lors de la conversion")
    } finally {
      setIsConvertingToProforma(false)
    }
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white text-sm font-medium rounded-lg transition-colors"
        >
          Actions
          <ChevronDown className="h-4 w-4" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="z-50 min-w-[12rem] overflow-hidden rounded-md border border-slate-200 bg-white p-1 shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 dark:border-slate-700 dark:bg-slate-800"
          align="end"
        >
          <DropdownMenu.Item
            onClick={handleConvertToInvoice}
            disabled={isConvertingToInvoice}
            className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-green-100 focus:text-green-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-green-900/20 dark:focus:text-green-400"
          >
            <Receipt className="mr-2 h-4 w-4" />
            <span>{isConvertingToInvoice ? "Conversion..." : "Convertir en facture"}</span>
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onClick={handleConvertToProforma}
            disabled={isConvertingToProforma}
            className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-blue-100 focus:text-blue-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-blue-900/20 dark:focus:text-blue-400"
          >
            <FileText className="mr-2 h-4 w-4" />
            <span>{isConvertingToProforma ? "Conversion..." : "Convertir en proforma"}</span>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-slate-200 dark:bg-slate-700" />
          <DropdownMenu.Item asChild>
            <Link
              href="/admin/trading/facturation"
              className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-slate-100 focus:text-slate-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-slate-700 dark:focus:text-slate-50"
            >
              <Receipt className="mr-2 h-4 w-4" />
              <span>Facturation</span>
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild>
            <Link
              href="/admin/trading/facturation/devis"
              className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-slate-100 focus:text-slate-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-slate-700 dark:focus:text-slate-50"
            >
              <List className="mr-2 h-4 w-4" />
              <span>Liste</span>
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-slate-200 dark:bg-slate-700" />
          <DropdownMenu.Item asChild>
            <Link
              href={`/admin/trading/facturation/devis/${quoteId}/print`}
              target="_blank"
              className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-slate-100 focus:text-slate-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-slate-700 dark:focus:text-slate-50"
            >
              <Printer className="mr-2 h-4 w-4" />
              <span>Imprimer / PDF</span>
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild>
            <a
              href={`/api/quote/${quoteId}/export-word`}
              download
              className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-green-100 focus:text-green-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-green-900/20 dark:focus:text-green-400"
            >
              <File className="mr-2 h-4 w-4" />
              <span>Exporter Word</span>
            </a>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
