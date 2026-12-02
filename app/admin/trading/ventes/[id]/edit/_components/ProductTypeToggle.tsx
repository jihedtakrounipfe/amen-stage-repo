"use client"

import { useEffect } from "react"

export function ProductTypeToggle() {
  useEffect(() => {
    const productType = document.getElementById("productType")
    const vehicleField = document.getElementById("vehicleField")
    const productField = document.getElementById("productField")

    if (!productType || !vehicleField || !productField) return

    function toggleFields() {
      const selectElement = productType as HTMLSelectElement
      if (selectElement.value === "vehicle") {
        vehicleField.classList.remove("hidden")
        productField.classList.add("hidden")
      } else {
        vehicleField.classList.add("hidden")
        productField.classList.remove("hidden")
      }
    }

    toggleFields() // Initialiser au chargement

    productType.addEventListener("change", toggleFields)

    return () => {
      productType.removeEventListener("change", toggleFields)
    }
  }, [])

  return null
}
