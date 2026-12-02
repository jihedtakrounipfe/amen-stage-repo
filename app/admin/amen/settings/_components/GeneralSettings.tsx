import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { updateSettings } from "@/app/actions/settings"
import { BusinessUnit } from "@prisma/client"

export function GeneralSettings({ data }: { data: any }) {
  async function save(formData: FormData) {
    "use server"
    const payload = {
      companyName: String(formData.get("companyName") || "").trim(),
      email: String(formData.get("email") || "").trim(),
      phone: String(formData.get("phone") || "").trim(),
      whatsapp: String(formData.get("whatsapp") || "").trim(),
      address: String(formData.get("address") || "").trim(),
      socials: {
        facebook: String(formData.get("facebook") || "").trim(),
        instagram: String(formData.get("instagram") || "").trim(),
        linkedin: String(formData.get("linkedin") || "").trim(),
      },
      seo: {
        title: String(formData.get("seoTitle") || "").trim(),
        description: String(formData.get("seoDescription") || "").trim(),
      },
    }
    await updateSettings(BusinessUnit.AMEN, payload)
  }

  return (
    <Card className="border-amen-gray-dark dark:border-slate-700 bg-amen-bg-card dark:bg-slate-800">
      <CardHeader>
        <CardTitle className="text-amen-text-dark dark:text-slate-100">Informations générales</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={save} className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">Nom société</label>
            <input
              name="companyName"
              defaultValue={data.companyName || ""}
              className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">Email</label>
            <input
              name="email"
              type="email"
              defaultValue={data.email || ""}
              className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">Téléphone</label>
            <input
              name="phone"
              type="tel"
              defaultValue={data.phone || ""}
              className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">WhatsApp</label>
            <input
              name="whatsapp"
              defaultValue={data.whatsapp || ""}
              className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">Adresse</label>
            <input
              name="address"
              defaultValue={data.address || ""}
              className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
            />
          </div>

          <div className="md:col-span-2 mt-4 text-sm font-semibold text-amen-text-dark dark:text-slate-100">
            Réseaux sociaux
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">Facebook</label>
            <input
              name="facebook"
              defaultValue={data.socials?.facebook || ""}
              className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">Instagram</label>
            <input
              name="instagram"
              defaultValue={data.socials?.instagram || ""}
              className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">LinkedIn</label>
            <input
              name="linkedin"
              defaultValue={data.socials?.linkedin || ""}
              className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
            />
          </div>

          <div className="md:col-span-2 mt-4 text-sm font-semibold text-amen-text-dark dark:text-slate-100">SEO</div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">Titre</label>
            <input
              name="seoTitle"
              defaultValue={data.seo?.title || ""}
              className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">Description</label>
            <textarea
              name="seoDescription"
              defaultValue={data.seo?.description || ""}
              className="min-h-24 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 py-2 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
            />
          </div>

          <div className="md:col-span-2 flex justify-end">
            <Button type="submit" className="bg-amen-primary hover:bg-amen-primary-dark text-white">
              Enregistrer
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
