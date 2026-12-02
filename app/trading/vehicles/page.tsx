import { redirect } from "next/navigation"

// Rediriger vers la page des véhicules neufs par défaut
export default function VehiclesPage() {
  redirect("/trading/vehicles/neuf")
}
