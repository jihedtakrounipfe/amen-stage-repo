"use client"

import { useEffect, useState } from "react"

export function ProductTypeToggle() {
  const [productType, setProductType] = useState<"vehicle" | "product">("vehicle")

  useEffect(() => {
    const vehicleField = document.getElementById("vehicleField")
    const productField = document.getElementById("productField")
    const vehicleId = document.getElementById("vehicleId") as HTMLSelectElement
    const productId = document.getElementById("productId") as HTMLSelectElement
    const productTypeSelect = document.getElementById("productType") as HTMLSelectElement

    if (!vehicleField || !productField || !vehicleId || !productId || !productTypeSelect) return

    function toggleFields() {
      if (productType === "vehicle") {
        vehicleField.classList.remove("hidden")
        productField.classList.add("hidden")
        if (vehicleId) vehicleId.required = true
        if (productId) productId.required = false
        if (productId) productId.value = ""
      } else {
        vehicleField.classList.add("hidden")
        productField.classList.remove("hidden")
        if (vehicleId) vehicleId.required = false
        if (productId) productId.required = true
        if (vehicleId) vehicleId.value = ""
      }
    }

    toggleFields()

    const handleChange = (e: Event) => {
      const target = e.target as HTMLSelectElement
      setProductType(target.value as "vehicle" | "product")
    }

    productTypeSelect.addEventListener("change", handleChange)

    return () => {
      productTypeSelect.removeEventListener("change", handleChange)
    }
  }, [productType])

  return null
}


