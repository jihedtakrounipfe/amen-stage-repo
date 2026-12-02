"use client"

import { useState } from "react"
import * as DropdownMenu from "@radix-ui/react-dropdown-menu"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronDown, Edit, Receipt, List, Printer, File, Trash2 } from "lucide-react"

interface ActionsMenuProps {
  invoiceId: string
  canDelete: boolean
  deleteAction: () => Promise<any>
}

export function ActionsMenu({ invoiceId, canDelete, deleteAction }: ActionsMenuProps) {
  const router = useRouter()
  const [isDeleting, setIsDeleting] = useState(false)

  async function handleDelete() {
    if (!confirm("Êtes-vous sûr de vouloir supprimer cette facture ? Cette action est irréversible.")) {
      return
    }

    setIsDeleting(true)
    try {
      const res = await deleteAction()
      if (res.success) {
        router.push("/admin/trading/facturation/factures")
        router.refresh()
      } else {
        alert(res.error || "Erreur lors de la suppression")
      }
    } catch (error) {
      console.error("Error deleting invoice:", error)
      alert("Erreur lors de la suppression")
    } finally {
      setIsDeleting(false)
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
          <DropdownMenu.Item asChild>
            <Link
              href={`/admin/trading/facturation/factures/${invoiceId}/edit`}
              className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-blue-100 focus:text-blue-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-blue-900/20 dark:focus:text-blue-400"
            >
              <Edit className="mr-2 h-4 w-4" />
              <span>Éditer</span>
            </Link>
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
              href="/admin/trading/facturation/factures"
              className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-slate-100 focus:text-slate-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-slate-700 dark:focus:text-slate-50"
            >
              <List className="mr-2 h-4 w-4" />
              <span>Liste</span>
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-slate-200 dark:bg-slate-700" />
          <DropdownMenu.Item asChild>
            <Link
              href={`/admin/trading/facturation/factures/${invoiceId}/print`}
              target="_blank"
              className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-slate-100 focus:text-slate-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-slate-700 dark:focus:text-slate-50"
            >
              <Printer className="mr-2 h-4 w-4" />
              <span>Imprimer / PDF</span>
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild>
            <a
              href={`/api/invoice/${invoiceId}/export-word`}
              download
              className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-green-100 focus:text-green-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-green-900/20 dark:focus:text-green-400"
            >
              <File className="mr-2 h-4 w-4" />
              <span>Exporter Word</span>
            </a>
          </DropdownMenu.Item>
          {canDelete && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-slate-200 dark:bg-slate-700" />
              <DropdownMenu.Item
                onClick={handleDelete}
                disabled={isDeleting}
                className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-red-100 focus:text-red-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-red-900/20 dark:focus:text-red-400"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                <span>{isDeleting ? "Suppression..." : "Supprimer"}</span>
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
