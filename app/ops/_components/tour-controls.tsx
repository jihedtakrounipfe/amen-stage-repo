import { Flag, Gauge, Play, RotateCcw, Truck } from "lucide-react"
import { completeTourAction, reopenTourAction, startTodayTourAction } from "@/app/actions/ops"
import { OpsForm } from "./form"
import { OpsDrawer } from "./drawer"

type Van = { id: string; name: string; plate: string | null; odometerKm: number | null; sellerUserId: string | null }
type Holder = { name: string; number: string; units: number }

const km = (value: number) => `${value.toLocaleString("fr-FR")} km`

const bigNumber =
  "mt-2 block w-full min-h-16 rounded-2xl border-0 bg-slate-50 px-4 text-center text-3xl font-bold tabular-nums tracking-wider text-slate-900 ring-2 ring-inset ring-slate-200 outline-none placeholder:text-slate-300 focus:bg-white focus:ring-violet-500"

/**
 * Démarrer la tournée : choisir la voiture (s'il en a plusieurs), relever le compteur, démarrer.
 * Écrit en grand et en phrases simples : c'est la première chose que fait le vendeur le matin.
 */
export function StartTourCard({
  vans,
  vanId,
  userId,
  loaded,
  loadingText,
  session = 1,
  holders,
}: {
  vans: Van[]
  vanId: string | null
  userId: string
  /** 2 = deuxième séance de la journée (après une tournée terminée). */
  session?: number
  /** Voitures dont le stock est encore au nom d'un autre vendeur. */
  holders?: Map<string, Holder>
  /** Bon de chargement du jour déjà fait. */
  loaded: boolean
  loadingText?: string
}) {
  const current = vans.find((van) => van.id === vanId) ?? vans[0]
  if (!current) {
    return (
      <div id="demarrer" className="rounded-3xl bg-amber-50 p-5 text-amber-950 ring-1 ring-amber-200">
        <p className="text-lg font-bold">Aucune voiture ne vous est attribuée</p>
        <p className="mt-1 text-sm">Demandez au responsable de vous attribuer une voiture. Ensuite vous pourrez démarrer votre tournée.</p>
      </div>
    )
  }
  return (
    <div id="demarrer" className="scroll-mt-24 rounded-3xl bg-white p-5 shadow-sm ring-2 ring-violet-200 sm:p-6">
      <p className="text-xs font-bold uppercase tracking-wide text-violet-600">À faire maintenant</p>
      <h2 className="mt-1 flex items-center gap-2 text-xl font-bold text-slate-900">
        <Play className="h-6 w-6 fill-violet-600 text-violet-600" /> {session > 1 ? `Démarrer ma ${session}ᵉ tournée` : "Démarrer ma tournée"}
      </h2>
      <p className="mt-1.5 text-[15px] leading-6 text-slate-600">
        Avant de partir, regardez le <b>compteur kilométrique</b> de la voiture et tapez le nombre ci-dessous.
      </p>
      {session > 1 ? (
        <p className="mt-3 rounded-2xl bg-violet-50 px-3 py-2.5 text-sm text-violet-900">
          Nouvelle séance : les clients pas encore vus sont repris. Le compteur repart du relevé de fin de la tournée précédente.
        </p>
      ) : null}
      {!loaded && session === 1 ? (
        <p className="mt-3 flex items-start gap-2 rounded-2xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
          <Truck className="mt-0.5 h-4 w-4 shrink-0" />
          {loadingText || "La voiture n’a pas encore été chargée aujourd’hui. Passez au magasin pour le chargement avant de partir."}
        </p>
      ) : null}
      <div className="mt-4">
        <OpsForm action={startTodayTourAction} submit={session > 1 ? `▶  Démarrer la ${session}ᵉ tournée` : "▶  Démarrer ma tournée"} pendingLabel="Démarrage…" big resetOnSuccess={false}>
          {vans.length > 1 ? (
            <fieldset>
              <legend className="text-sm font-semibold text-slate-800">Ma voiture aujourd’hui</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {vans.map((van) => (
                  <label
                    key={van.id}
                    className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl p-3 ring-1 ring-inset ring-slate-200 has-[:checked]:bg-violet-50 has-[:checked]:ring-2 has-[:checked]:ring-violet-500"
                  >
                    <input type="radio" name="locationId" value={van.id} defaultChecked={van.id === current.id} required className="h-5 w-5 accent-violet-600" />
                    <span className="min-w-0">
                      <span className="block font-semibold text-slate-900">
                        {van.name}
                        {van.plate ? ` · ${van.plate}` : ""}
                      </span>
                      <span className="block text-xs text-slate-500">
                        {van.sellerUserId === userId ? "Ma voiture" : "Voiture de remplacement"}
                        {van.odometerKm ? ` · dernier relevé ${km(van.odometerKm)}` : ""}
                      </span>
                      {holders?.get(van.id) ? (
                        <span className="block text-xs font-semibold text-amber-700">
                          Stock de {holders.get(van.id)!.name} à bord ({holders.get(van.id)!.units} pièce(s))
                        </span>
                      ) : null}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <>
              <input type="hidden" name="locationId" value={current.id} />
              <p className="flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
                <Truck className="h-4 w-4 text-slate-400" />
                <b>{current.name}</b>
                {current.plate ? <span className="text-slate-500">· {current.plate}</span> : null}
              </p>
            </>
          )}
          {vans.some((van) => holders?.get(van.id)) ? (
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-inset ring-amber-200">
              <input type="checkbox" name="takeStock" value="1" className="mt-0.5 h-5 w-5 accent-violet-600" />
              <span>
                <b>Je reprends le stock de la voiture tel qu’il est.</b>
                <span className="block text-xs">
                  {vans
                    .filter((van) => holders?.get(van.id))
                    .map((van) => `${van.name} : bon ${holders!.get(van.id)!.number} de ${holders!.get(van.id)!.name}, ${holders!.get(van.id)!.units} pièce(s)`)
                    .join(" · ")}
                  . Le stock passe à votre nom ; en cas de doute, comptez-le d’abord avec le magasin.
                </span>
              </span>
            </label>
          ) : null}
          <label className="block">
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Gauge className="h-4 w-4 text-violet-600" /> Compteur au départ (km)
            </span>
            <input
              name="startKm"
              required
              inputMode="numeric"
              pattern="[0-9 ]*"
              autoComplete="off"
              placeholder={current.odometerKm ? String(current.odometerKm) : "Ex. 125430"}
              className={bigNumber}
            />
            <span className="mt-1.5 block text-xs text-slate-500">
              {current.odometerKm ? `Dernier relevé de ${current.name} : ${km(current.odometerKm)}. Le nombre doit être égal ou plus grand.` : "Le nombre écrit sur le compteur du tableau de bord."}
            </span>
          </label>
        </OpsForm>
      </div>
    </div>
  )
}

/** Terminer la tournée : relever le compteur au retour. */
export function EndTourButton({
  tourId,
  startKm,
  visited,
  planned,
  sales,
  variant = "secondary",
  size = "md",
}: {
  tourId: string
  startKm: number | null
  visited: number
  planned: number
  sales: string
  variant?: "primary" | "secondary"
  size?: "md" | "lg"
}) {
  return (
    <OpsDrawer
      label="Terminer ma tournée"
      icon="none"
      variant={variant}
      size={size}
      title="Terminer ma tournée"
      description="De retour : regardez le compteur de la voiture et tapez le nombre. Après, la vente est fermée pour aujourd’hui."
    >
      <div className="mb-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-slate-50 p-3">
          <p className="text-lg font-bold tabular-nums text-slate-900">{planned ? `${visited}/${planned}` : visited}</p>
          <p className="text-xs text-slate-500">Visites</p>
        </div>
        <div className="col-span-2 rounded-2xl bg-slate-50 p-3">
          <p className="text-lg font-bold tabular-nums text-slate-900">{sales}</p>
          <p className="text-xs text-slate-500">Ventes du jour</p>
        </div>
      </div>
      {planned > visited ? (
        <p className="mb-4 rounded-2xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
          Il reste {planned - visited} client(s) non visité(s) dans votre tournée.
        </p>
      ) : null}
      <OpsForm action={completeTourAction} submit="Terminer la tournée" pendingLabel="Clôture…" big>
        <input type="hidden" name="tourId" value={tourId} />
        <label className="block">
          <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Flag className="h-4 w-4 text-violet-600" /> Compteur au retour (km)
          </span>
          <input
            name="endKm"
            required
            inputMode="numeric"
            pattern="[0-9 ]*"
            autoComplete="off"
            placeholder={startKm != null ? String(startKm) : "Ex. 125610"}
            className={bigNumber}
          />
          <span className="mt-1.5 block text-xs text-slate-500">{startKm != null ? `Au départ : ${km(startKm)}.` : "Le nombre écrit sur le compteur."}</span>
        </label>
      </OpsForm>
    </OpsDrawer>
  )
}

/** Tournée close par erreur : la reprendre aujourd'hui. */
export function ReopenTourButton({ tourId }: { tourId: string }) {
  return (
    <OpsDrawer label="Reprendre ma tournée" icon="none" variant="secondary" size="sm" title="Reprendre la tournée ?" description="Si vous l’avez terminée par erreur. Vous relèverez à nouveau le compteur à la fin.">
      <OpsForm action={reopenTourAction} submit="Reprendre la tournée" tone="neutral">
        <input type="hidden" name="tourId" value={tourId} />
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <RotateCcw className="h-4 w-4" /> La vente sera de nouveau ouverte.
        </p>
      </OpsForm>
    </OpsDrawer>
  )
}

