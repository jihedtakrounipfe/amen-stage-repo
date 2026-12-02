import { guardPage } from "@/lib/ops/guard"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { IMPORT_KINDS, IMPORT_SPECS, isImportKind, type ImportKind } from "@/lib/ops/import-spec"
import { canImport } from "@/lib/ops/import-run"
import { OpsPageHeader, OpsPanel, OpsTabs } from "../_components/ui"
import { ImportDesk } from "./import-desk"

/** Ordre conseillé : les soldes et le stock s'appuient sur les fiches déjà importées. */
const ORDER_HINT: Partial<Record<ImportKind, string>> = {
  stock: "Importez d’abord les articles.",
  "soldes-clients": "Importez d’abord les clients.",
  "soldes-fournisseurs": "Importez d’abord les fournisseurs.",
}

export default async function ImportPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await guardPage("/import")
  const ctx = await getOpsContext()
  const allowed = IMPORT_KINDS.filter((kind) => canImport(ctx, kind))
  if (!allowed.length) return <p className="text-sm text-slate-600">Vous n’avez le droit d’importer aucune donnée.</p>
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  const kind: ImportKind = isImportKind(sp.type) && allowed.includes(sp.type) ? sp.type : allowed[0]
  const spec = IMPORT_SPECS[kind]
  const columns = spec.columns.filter((column) => column.key !== "cost" || ctx.canSeeCosts)

  return (
    <div className="space-y-6">
      <OpsPageHeader
        icon="file"
        eyebrow="Démarrage"
        title="Import Excel"
        description="Reprenez vos articles, clients, fournisseurs, stock et soldes depuis Excel. Le fichier est contrôlé ligne par ligne avant tout enregistrement."
      />
      <OpsTabs tabs={allowed.map((item) => ({ href: `${href("/import")}?type=${item}`, label: IMPORT_SPECS[item].title, active: item === kind }))} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <OpsPanel title={spec.title} description={spec.description}>
          {ORDER_HINT[kind] ? <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{ORDER_HINT[kind]}</p> : null}
          <ImportDesk key={kind} kind={kind} templateUrl={`/api/ops/import?template=${kind}`} />
        </OpsPanel>

        <OpsPanel title="Colonnes" description="Les en-têtes proches sont reconnus (Réf, Désignation, PV HT…). L’ordre est libre.">
          <ul className="divide-y divide-slate-100 text-sm">
            {columns.map((column) => (
              <li key={column.key} className="py-2">
                <p className="font-medium text-slate-800">
                  {column.label}
                  {column.required ? <span className="ml-1 text-rose-600">*</span> : null}
                </p>
                {column.hint ? <p className="text-xs text-slate-500">{column.hint}</p> : null}
              </li>
            ))}
          </ul>
        </OpsPanel>
      </div>
    </div>
  )
}
