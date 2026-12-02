import { canOpenPage } from "@/lib/ops/pages"
import { IfPage } from "@/app/ops/_components/if-page"
import { guardPage } from "@/lib/ops/guard"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing, loadMapData } from "@/lib/ops/queries"
import { isPeriodKey, periodTabs, type PeriodKey } from "@/lib/ops/periods"
import { OpsMissing } from "../_components/shell"
import { OpsBusinessMapView } from "../_components/business-map-view"
import { OpsLinkButton, OpsPageHeader, OpsStatStrip, OpsTabs } from "../_components/ui"

function dinars(millimes: number) {
  return `${Math.round(millimes / 1000).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TND`
}

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/carte")
  const ctx = await getOpsContext()
  const sp = await searchParams
  const period: PeriodKey = isPeriodKey(sp.periode) ? sp.periode : "mois"
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  try {
    const data = await loadMapData(ctx, period)
    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="pin"
          eyebrow="Géographie"
          title="Carte terrain"
          description="Vos clients, dépôts, voitures et la dernière position de chaque vendeur aujourd’hui."
          actions={<IfPage path="/tournees"><OpsLinkButton href={href("/tournees")}>Voir les tournées</OpsLinkButton></IfPage>}
        />
        <OpsStatStrip
          items={[
            {
              label: "Clients sur la carte",
              value: `${data.totals.customers - data.totals.missingGps}/${data.totals.customers}`,
              hint: data.totals.missingGps ? `${data.totals.missingGps} sans position GPS` : "Tous placés",
              icon: "pin",
              tone: data.totals.missingGps ? "amber" : "emerald",
              href: canOpenPage(ctx, "/clients") ? href("/clients") : undefined,
            },
            { label: `Ventes · ${data.periodLabel}`, value: dinars(data.totals.turnover), hint: "Clients de votre périmètre", icon: "trend", tone: "violet" },
            { label: "Ils doivent", value: dinars(data.totals.due), hint: "Crédits en cours", icon: "wallet", tone: "rose", href: canOpenPage(ctx, "/echeances") ? href("/echeances") : undefined },
            ...(data.totals.vanValue != null
              ? [{ label: "Stock en voitures", value: dinars(data.totals.vanValue), hint: `${data.totals.vans} voiture(s) · prix de revient`, icon: "truck" as const, tone: "sky" as const }]
              : []),
          ]}
        />
        <OpsTabs tabs={periodTabs(href("/carte"), period)} />
        <OpsBusinessMapView clients={data.clients} stocks={data.stocks} sellers={data.sellers} periodLabel={data.periodLabel} />
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
