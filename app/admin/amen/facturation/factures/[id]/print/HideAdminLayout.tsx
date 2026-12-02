"use client"

import { useEffect } from "react"

export function HideAdminLayout() {
  useEffect(() => {
    // Masquer uniquement les éléments spécifiques du layout admin
    const hideElements = () => {
      // Masquer AdminShell et ses enfants (mais pas notre conteneur)
      const adminShells = document.querySelectorAll('[class*="AdminShell"]:not(.invoice-print-container), [class*="AdminSidebar"], aside:not(.invoice-content), nav:not(.invoice-header), header:not(.invoice-header)')
      adminShells.forEach((el) => {
        if (el instanceof HTMLElement && !el.closest('.invoice-print-container')) {
          el.style.display = 'none'
        }
      })

      // Masquer les boutons et liens (mais pas dans notre conteneur)
      const buttons = document.querySelectorAll('button:not(.invoice-print-container button), .no-print, [data-no-print]')
      buttons.forEach((el) => {
        if (el instanceof HTMLElement && !el.closest('.invoice-print-container')) {
          el.style.display = 'none'
        }
      })
    }

    // Attendre que le DOM soit prêt
    setTimeout(hideElements, 100)
    
    // Observer pour masquer les nouveaux éléments ajoutés dynamiquement
    const observer = new MutationObserver(() => {
      setTimeout(hideElements, 50)
    })
    observer.observe(document.body, { childList: true, subtree: true })

    return () => {
      observer.disconnect()
    }
  }, [])

  return null
}
