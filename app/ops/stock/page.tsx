import { canOpenPage } from "@/lib/ops/pages"
import { guardPage } from "@/lib/ops/guard"
import { SearchSelect } from "@/app/ops/_components/search-select"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing, loadCatalog, loadStocks } from "@/lib/ops/queries"
import { webAvailable } from "@/lib/ops/stock"
import { formatTnd } from "@/lib/ops/money"
import { OpsMissing } from "../_components/shell"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsDataTable } from "../_components/data-table"
import { GpsFields } from "../_components/gps-fields"
import { OpsBadge, OpsCard, OpsPageHeader, OpsStatStrip, OpsTabs } from "../_components/ui"
import { OpsRowActions, OpsDangerSubmit } from "../_components/row-actions"
import { classifyProductsAction, createLocationAction, deleteProductAction, productAction, transferAction, updateLocationAction, updateProductAction } from "@/app/actions/ops"
import { ACTIVITIES, STOCK_ACTIVITIES, activityInfo, isActivity } from "@/lib/ops/activities"
import { ProductPriceFields } from "../_components/product-prices"
import { valueOf } from "@/lib/ops/packaging"
import { formatUnits, perCarton } from "@/lib/ops/packaging"
import { PackQtyInput } from "../_components/pack-qty"
import { NewTransferButton, TransfersPanel, pendingTransfersFor } from "./transfers"

const LOW = 5

function dinars(millimes: number) {
  return `${Math.round(millimes / 1000).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TND`
}

function kindLabel(kind: string) {
  return kind === "VAN" ? "Voiture" : kind === "SHOP" ? "Magasin" : "Dépôt"
}

export default async function StockPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/stock")
  const ctx = await getOpsContext()
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  const tab = sp.vue === "positions" ? "positions" : sp.vue === "emplacements" ? "emplacements" : sp.vue === "transferts" ? "transferts" : "articles"
  try {
    const [stocks, catalog, toReceive] = await Promise.all([loadStocks(ctx), loadCatalog(ctx), pendingTransfersFor(ctx)])

    const byProduct = new Map<string, { depot: number; van: number; reserved: number; free: number }>()
    for (const row of stocks) {
      const current = byProduct.get(row.productId) ?? { depot: 0, van: 0, reserved: 0, free: 0 }
      if (row.location.kind === "VAN") current.van += row.onHand
      else {
        current.depot += row.onHand
        current.free += row.location.kind === "DEPOT" ? webAvailable(row) : row.onHand - row.reserved
      }
      current.reserved += row.reserved
      byProduct.set(row.productId, current)
    }
    const articles = catalog.products.map((product) => {
      const qty = byProduct.get(product.id) ?? { depot: 0, van: 0, reserved: 0, free: 0 }
      const marginBp = product.sellMillimes > 0 ? Math.round(((product.sellMillimes - product.costMillimes) * 10_000) / product.sellMillimes) : 0
      return { ...product, ...qty, total: qty.depot + qty.van, marginBp }
    })
    // Valorisation au prix de revient pour ceux qui ont le droit, sinon au prix de vente.
    const costs = ctx.canSeeCosts
    const unitValue = (product: { costMillimes: number; sellMillimes: number }) => (costs ? product.costMillimes : product.sellMillimes)
    const depotValue = stocks.filter((row) => row.location.kind !== "VAN").reduce((sum, row) => sum + valueOf(row.onHand, unitValue(row.product), row.product), 0)
    const vanValue = stocks.filter((row) => row.location.kind === "VAN").reduce((sum, row) => sum + valueOf(row.onHand, unitValue(row.product), row.product), 0)
    const saleValue = stocks.reduce((sum, row) => sum + valueOf(row.onHand, row.product.sellMillimes, row.product), 0)
    const outOfStock = articles.filter((row) => row.total <= 0).length
    const low = articles.filter((row) => row.total > 0 && row.depot <= LOW * perCarton(row)).length

    const locationValue = catalog.locations.map((location) => {
      const rows = stocks.filter((row) => row.locationId === location.id)
      return {
        ...location,
        units: rows.reduce((sum, row) => sum + row.onHand, 0),
        value: rows.reduce((sum, row) => sum + valueOf(row.onHand, unitValue(row.product), row.product), 0),
      }
    })

    const tabHref = (value: string) => `${href("/stock")}${value === "articles" ? "" : `?vue=${value}`}`
    // Filtres de la liste des articles : activité, état du stock, tri.
    const visibleActivities = STOCK_ACTIVITIES.filter((item) => !ctx.activities.length || ctx.activities.includes(item.value))
    const activity = isActivity(sp.activite) ? sp.activite : null
    const listHref = (change: Record<string, string | undefined>) => {
      const params = new URLSearchParams()
      const next = { activite: activity ?? undefined, etat: sp.etat, tri: sp.tri, ...change }
      for (const [key, value] of Object.entries(next)) if (value) params.set(key, value)
      const query = params.toString()
      return `${href("/stock")}${query ? `?${query}` : ""}`
    }
    const shownArticles = articles
      .filter((row) => !activity || row.activity === activity)
      .filter((row) =>
        sp.etat === "rupture" ? row.total <= 0 : sp.etat === "faible" ? row.total > 0 && row.depot <= LOW * perCarton(row) : sp.etat === "ok" ? row.depot > LOW * perCarton(row) : true,
      )
      .sort((a, b) =>
        sp.tri === "nom"
          ? a.name.localeCompare(b.name, "fr")
          : sp.tri === "prix"
            ? b.sellMillimes - a.sellMillimes
            : sp.tri === "stock"
              ? b.total - a.total
              : a.total - b.total || a.name.localeCompare(b.name, "fr"),
      )

    const section = (title: string) => <p className="pt-3 text-xs font-semibold uppercase tracking-wide text-slate-400 first:pt-0">{title}</p>
    const productFields = (product?: (typeof catalog.products)[number]) => (
      <>
        {section("Article")}
        <Field label="Nom de l’article">
          <input name="name" required defaultValue={product?.name} className={fieldClass} placeholder="Eau minérale 1,5 L (pack de 6)" />
        </Field>
        <FieldGrid>
          <Field label="Référence (SKU)" hint={product ? "Ne change plus après création" : undefined}>
            <input name="sku" required={!product} disabled={Boolean(product)} defaultValue={product?.sku} className={fieldClass} />
          </Field>
          <Field label="Code-barres (carton)">
            <input name="barcode" defaultValue={product?.barcode || ""} className={fieldClass} />
          </Field>
          <Field label="Code-barres (pièce)" hint="Si l’article se vend aussi à la pièce">
            <input name="unitBarcode" defaultValue={product?.unitBarcode || ""} className={fieldClass} />
          </Field>
          <Field label="Activité">
            <select name="activity" defaultValue={product?.activity || sp.activite || "GROS"} className={fieldClass}>
              {ACTIVITIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </Field>
        </FieldGrid>

        {section("Conditionnement, prix et TVA")}
        <ProductPriceFields
          showCost={costs}
          showMargin={ctx.canSeeMargins}
          existing={Boolean(product)}
          initial={{
            unitsPerCarton: product?.unitsPerCarton ?? 1,
            unitPremiumBp: product?.unitPremiumBp ?? 0,
            // Nouvel article : au carton seulement tant qu’on n’autorise pas la pièce (protège les cartons de groupage).
            unitSale: product?.unitSale ?? false,
            sell: product?.sellMillimes ?? 0,
            semi: product?.semiMillimes ?? null,
            shop: product?.shopMillimes ?? null,
            cost: product?.costMillimes ?? 0,
            vatBp: product?.vatBp ?? 1900,
          }}
        />

        {section("Photo")}
        <div className="flex items-center gap-3">
          {product?.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.imageUrl} alt={product.name} className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-slate-200" />
          ) : null}
          <input
            name="image"
            type="file"
            accept="image/*"
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-violet-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-violet-700"
          />
          {product?.imageUrl ? (
            <label className="flex shrink-0 items-center gap-1.5 text-xs text-slate-500">
              <input type="checkbox" name="removeImage" value="1" className="h-4 w-4 accent-rose-600" /> Retirer
            </label>
          ) : null}
        </div>
      </>
    )

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="package"
          eyebrow="Logistique"
          title="Stock & articles"
          description="Ce qu’il y a au dépôt et dans chaque voiture, la valeur du stock et les articles à réapprovisionner."
          actions={
            ctx.canStock ? (
              <>
                <NewTransferButton ctx={ctx} />
                {ctx.role === "ADMIN" ? (
                <OpsDrawer label="Mouvement voiture" variant="secondary" icon="none" title="Mouvement voiture ↔ dépôt (direction)" description="Correction ponctuelle. Au quotidien, la voiture se charge par un bon de sortie et se vide par l’arrêté du soir.">
                  <OpsForm action={transferAction} submit="Déplacer le stock">
                    <Field label="Article">
                      <SearchSelect name="productId" options={catalog.products.map((product) => ({ value: product.id, label: `${product.name}` }))} required quickCreate="product" />
                    </Field>
                    <FieldGrid>
                      <Field label="Depuis">
                        <select name="fromId" className={fieldClass} required>
                          {catalog.locations.map((location) => (
                            <option key={location.id} value={location.id}>
                              {location.name} · {kindLabel(location.kind)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Vers">
                        <select name="toId" className={fieldClass} required>
                          {catalog.locations.map((location) => (
                            <option key={location.id} value={location.id}>
                              {location.name} · {kindLabel(location.kind)}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </FieldGrid>
                    <Field label="Quantité">
                      <PackQtyInput packs={Object.fromEntries(catalog.products.map((product) => [product.id, product.unitsPerCarton]))} />
                    </Field>
                  </OpsForm>
                </OpsDrawer>
                ) : null}
                <OpsDrawer label="Nouvel article" title="Nouvel article">
                  <OpsForm action={productAction} submit="Créer l’article">
                    {productFields()}
                  </OpsForm>
                </OpsDrawer>
              </>
            ) : null
          }
        />

        <OpsStatStrip
          items={[
            { label: "Stock au dépôt", value: dinars(depotValue), hint: costs ? "Valeur au prix de revient" : "Valeur au prix de vente", icon: "box", tone: "violet" },
            { label: "Stock en voitures", value: dinars(vanValue), hint: `${catalog.locations.filter((l) => l.kind === "VAN").length} voiture(s)`, icon: "truck", tone: "sky" },
            { label: "Valeur à la vente", value: dinars(saleValue), hint: costs && ctx.canSeeMargins ? `Marge potentielle ${dinars(saleValue - depotValue - vanValue)}` : "Dépôts et voitures visibles", icon: "trend", tone: "emerald" },
            { label: "À réapprovisionner", value: String(outOfStock + low), hint: `${outOfStock} en rupture · ${low} stock faible`, icon: "alert", tone: outOfStock ? "rose" : "amber", href: canOpenPage(ctx, "/achats") ? href("/achats") : undefined },
          ]}
        />

        <OpsTabs
          tabs={[
            { href: tabHref("articles"), label: "Articles", active: tab === "articles", count: articles.length },
            { href: tabHref("positions"), label: "Par emplacement", active: tab === "positions", count: stocks.length },
            ...(ctx.canStock || ctx.canFinance || ctx.role === "ADMIN" ? [{ href: tabHref("transferts"), label: toReceive ? `Transferts · ${toReceive} à recevoir` : "Transferts", active: tab === "transferts" }] : []),
            ...(ctx.canStock || ctx.canSettings ? [{ href: tabHref("emplacements"), label: "Dépôts & voitures", active: tab === "emplacements", count: catalog.locations.length }] : []),
          ]}
        />

        {tab === "articles" ? (
          <div className="space-y-3">
            <OpsTabs
              tabs={[
                { href: listHref({ activite: undefined }), label: "Toutes activités", active: !activity, count: articles.length },
                ...visibleActivities.map((item) => ({
                  href: listHref({ activite: item.value }),
                  label: item.short,
                  active: activity === item.value,
                  count: articles.filter((row) => row.activity === item.value).length,
                })),
              ]}
            />
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {[
                { value: undefined, label: "Tous" },
                { value: "rupture", label: `Rupture (${outOfStock})` },
                { value: "faible", label: `Stock faible (${low})` },
                { value: "ok", label: "En stock" },
              ].map((item) => (
                <a
                  key={item.label}
                  href={listHref({ etat: item.value })}
                  className={`inline-flex min-h-9 items-center rounded-full px-3 font-medium ${
                    (sp.etat || undefined) === item.value ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:ring-violet-300"
                  }`}
                >
                  {item.label}
                </a>
              ))}
              <span className="ml-auto text-xs text-slate-500">Trier :</span>
              {[
                { value: undefined, label: "Stock bas d’abord" },
                { value: "nom", label: "Nom" },
                { value: "prix", label: "Prix" },
                { value: "stock", label: "Plus de stock" },
              ].map((item) => (
                <a
                  key={item.label}
                  href={listHref({ tri: item.value })}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${(sp.tri || undefined) === item.value ? "bg-violet-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}
                >
                  {item.label}
                </a>
              ))}
            </div>
          <OpsDataTable
            title="Articles"
            empty="Aucun article ne correspond."
            rows={shownArticles}
            searchPlaceholder="Nom, référence, code-barres…"
            search={(row) => `${row.name} ${row.sku} ${row.barcode || ""}`}
            actions={
              ctx.canStock && shownArticles.length ? (
                <OpsDrawer label="Classer par activité" variant="secondary" icon="none" title="Classer les articles par activité" description="Changez l’activité de plusieurs articles puis enregistrez une seule fois." wide>
                  <OpsForm action={classifyProductsAction} submit="Enregistrer le classement" resetOnSuccess={false}>
                    <ul className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto rounded-xl ring-1 ring-slate-200">
                      {shownArticles.map((row) => (
                        <li key={row.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                          <span className="min-w-0 truncate">
                            {row.name} <span className="text-xs text-slate-400">{row.sku}</span>
                          </span>
                          <select name={`activity_${row.id}`} defaultValue={row.activity} className="min-h-9 rounded-lg border-0 bg-white px-2 text-sm ring-1 ring-inset ring-slate-200">
                            {ACTIVITIES.map((item) => (
                            <option key={item.value} value={item.value}>
                              {item.label}
                            </option>
                            ))}
                          </select>
                        </li>
                      ))}
                    </ul>
                  </OpsForm>
                </OpsDrawer>
              ) : null
            }
            columns={[
              {
                key: "name",
                header: "Article",
                cell: (row) => (
                  <div className="flex items-center gap-3">
                    {row.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={row.imageUrl} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-xl object-cover ring-1 ring-slate-200" />
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-400">
                        {row.name.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{row.name}</p>
                    <p className="text-xs text-slate-400">
                      {row.sku}
                      {row.barcode ? ` · ${row.barcode}` : ""}
                      {activityInfo(row.activity) ? (
                        <span className="ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-white" style={{ background: activityInfo(row.activity)!.color }}>
                          {activityInfo(row.activity)!.short}
                        </span>
                      ) : null}
                    </p>
                  </div>
                  </div>
                ),
              },
              {
                key: "price",
                header: costs ? "Prix HT / revient" : "Prix HT",
                cell: (row) => (
                  <div>
                    <p className="font-medium tabular-nums">{formatTnd(row.sellMillimes)}</p>
                    {costs ? (
                      <p className="text-xs tabular-nums text-slate-400">
                        {formatTnd(row.costMillimes)} ·{" "}
                        <span className={row.marginBp < 1000 ? "text-rose-600" : "text-emerald-600"}>{(row.marginBp / 100).toFixed(1).replace(".", ",")} %</span>
                      </p>
                    ) : null}
                  </div>
                ),
              },
              { key: "depot", header: "Dépôt", className: "text-right tabular-nums", cell: (row) => formatUnits(row.depot, row) },
              { key: "van", header: "Voitures", className: "text-right tabular-nums", cell: (row) => formatUnits(row.van, row) },
              {
                key: "state",
                header: "État",
                cell: (row) =>
                  row.total <= 0 ? (
                    <OpsBadge tone="danger">Rupture</OpsBadge>
                  ) : row.depot <= LOW * perCarton(row) ? (
                    <OpsBadge tone="warn">Stock faible</OpsBadge>
                  ) : (
                    <OpsBadge tone="good">OK</OpsBadge>
                  ),
              },
              {
                key: "actions",
                header: "",
                className: "text-right",
                cell: (row) =>
                  ctx.canStock ? (
                    <div className="flex justify-end">
                      <OpsRowActions
                        editTitle={`Modifier ${row.name}`}
                        editContent={
                          <OpsForm action={updateProductAction} submit="Enregistrer" pendingLabel="Mise à jour…">
                            <input type="hidden" name="id" value={row.id} />
                            {productFields(row)}
                          </OpsForm>
                        }
                        dangerAction={<OpsDangerSubmit action={deleteProductAction} id={row.id} label="Désactiver" confirm={`Désactiver ${row.name} ?`} />}
                      />
                    </div>
                  ) : null,
              },
            ]}
          />
          </div>
        ) : null}

        {tab === "positions" ? (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {locationValue.map((location) => (
                <OpsCard key={location.id} className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-semibold text-slate-900">{location.name}</p>
                    <OpsBadge tone={location.kind === "VAN" ? "info" : "neutral"}>{kindLabel(location.kind)}</OpsBadge>
                  </div>
                  <p className="mt-2 text-xl font-bold tabular-nums text-slate-900">{dinars(location.value)}</p>
                  <p className="text-xs text-slate-500">{location.units} unité(s)</p>
                </OpsCard>
              ))}
            </div>
            <OpsDataTable
              title="Stock par emplacement"
              description="Sur place = physique. Réservé = commandes web. Libre = vendable."
              empty="Aucune position de stock."
              rows={stocks.map((row) => ({ ...row, id: `${row.productId}-${row.locationId}` }))}
              search={(row) => `${row.product.name} ${row.product.sku} ${row.location.name}`}
              columns={[
                { key: "product", header: "Article", cell: (row) => <span className="font-semibold text-slate-900">{row.product.name}</span> },
                {
                  key: "where",
                  header: "Emplacement",
                  cell: (row) => (
                    <span className="inline-flex items-center gap-2">
                      {row.location.name} <OpsBadge tone={row.location.kind === "VAN" ? "info" : "neutral"}>{kindLabel(row.location.kind)}</OpsBadge>
                    </span>
                  ),
                },
                { key: "onHand", header: "Sur place", className: "text-right tabular-nums", cell: (row) => formatUnits(row.onHand, row.product) },
                { key: "reserved", header: "Réservé", className: "text-right tabular-nums", cell: (row) => row.reserved },
                { key: "free", header: "Libre", className: "text-right tabular-nums", cell: (row) => formatUnits(row.location.kind === "DEPOT" ? webAvailable(row) : row.onHand - row.reserved, row.product) },
                { key: "value", header: costs ? "Valeur (revient)" : "Valeur (vente)", className: "text-right tabular-nums", cell: (row) => formatTnd(valueOf(row.onHand, unitValue(row.product), row.product)) },
              ]}
            />
          </>
        ) : null}

        {tab === "transferts" ? <TransfersPanel ctx={ctx} printHref={(id) => href(`/stock/transferts/${id}/print`)} /> : null}

        {tab === "emplacements" ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-violet-50 p-4 ring-1 ring-inset ring-violet-100 lg:col-span-2">
              <p className="text-sm text-violet-900">Les voitures et leur vendeur se gèrent aussi dans Utilisateurs → Voitures.</p>
              <OpsDrawer label="Nouvel emplacement" size="sm" title="Nouveau dépôt, magasin ou voiture">
                <OpsForm action={createLocationAction} submit="Créer l’emplacement">
                  <FieldGrid>
                    <Field label="Type">
                      <select name="kind" className={fieldClass}>
                        <option value="DEPOT">Dépôt</option>
                        <option value="SHOP">Magasin</option>
                        <option value="VAN">Voiture</option>
                      </select>
                    </Field>
                    <Field label="Nom">
                      <input name="name" required className={fieldClass} />
                    </Field>
                    <Field label="Immatriculation (voiture)">
                      <input name="plate" className={fieldClass} />
                    </Field>
                    <Field label="Adresse">
                      <input name="address" className={fieldClass} />
                    </Field>
                  </FieldGrid>
                  <GpsFields />
                </OpsForm>
              </OpsDrawer>
            </div>
            {catalog.locations.map((location) => (
              <OpsCard key={location.id} className="p-5">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">{location.name}</p>
                  <OpsBadge tone={location.kind === "VAN" ? "info" : "neutral"}>{kindLabel(location.kind)}</OpsBadge>
                </div>
                <OpsForm action={updateLocationAction} submit="Enregistrer" compact>
                  <input type="hidden" name="id" value={location.id} />
                  <input type="hidden" name="plate" value={location.plate || ""} />
                  <input type="hidden" name="odometerKm" value={location.odometerKm ?? ""} />
                  <input type="hidden" name="sellerUserId" value={location.sellerUserId || ""} />
                  <FieldGrid>
                    <Field label="Nom">
                      <input name="name" defaultValue={location.name} className={fieldClass} />
                    </Field>
                    <Field label="Adresse">
                      <input name="address" defaultValue={location.address || ""} className={fieldClass} />
                    </Field>
                  </FieldGrid>
                  <GpsFields lat={location.lat} lng={location.lng} />
                </OpsForm>
              </OpsCard>
            ))}
          </div>
        ) : null}
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
