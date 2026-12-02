import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"

export default async function InvoicePrintLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()

  if (!session?.user) {
    redirect("/login")
  }

  return (
    <div style={{ 
      minHeight: "100vh", 
      background: "white",
      width: "100%"
    }}>
      {children}
    </div>
  )
}
