"use client"

import { useState } from "react"
import { Share2 } from "lucide-react"
import { DossierShareModal } from "./DossierShareModal"

interface DossierShareButtonProps {
  dossierId: string
  dossierStatus: string
}

export function DossierShareButton({ dossierId, dossierStatus }: DossierShareButtonProps) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#3E4E6F] hover:bg-[#2E3A5F] dark:bg-[#5A6A8F] dark:hover:bg-[#4A5A7F] rounded-lg transition-colors"
      >
        <Share2 className="h-4 w-4" />
        Partager le dossier
      </button>
      {isOpen && (
        <DossierShareModal
          dossierId={dossierId}
          dossierStatus={dossierStatus}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  )
}



