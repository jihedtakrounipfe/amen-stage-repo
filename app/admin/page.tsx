import Link from "next/link"
import { Car, Shield, ArrowRight, Package } from "lucide-react"
import { LogoutButton } from "./_components/LogoutButton"
import { ThemeToggle } from "./_components/ThemeToggle"
import { getSessionUser, getUserPermissionKeys } from "@/lib/rbac"
import { ensureAmenCarsPermissions } from "@/lib/amen-cars-permissions"
import { ensureAmenGrosPermissions } from "@/lib/amen-gros-permissions"
import { ensureTritonisShopPermissions } from "@/lib/tritonis-shop-permissions"
import { ensureOpsPermissions } from "@/lib/ops/permissions"
import { getCompanyName } from "@/lib/brand"
import {
  getAmenPortalAccess,
  hasAnyAmenPortalAccess,
} from "@/lib/amen-group-admin"

const TRADING_COMPANY_NAME = getCompanyName("trading")

export default async function AdminPage() {
  const user = await getSessionUser()
  await ensureAmenCarsPermissions()
  await ensureAmenGrosPermissions()
  await ensureTritonisShopPermissions()
  await ensureOpsPermissions()
  const permissionKeys = await getUserPermissionKeys(user.id)

  const hasTradingPermission = permissionKeys.some((key) => key.startsWith("trading:"))
  const hasTradingShop = permissionKeys.some((key) => key.startsWith("trading:shop:"))
  const portalAccess = getAmenPortalAccess(permissionKeys)
  const hasAmenGroup = hasAnyAmenPortalAccess(portalAccess)

  const amenPortalCount = [portalAccess.fcr, portalAccess.shop, portalAccess.cars].filter(Boolean).length
  const amenGridClass =
    amenPortalCount >= 3
      ? "md:grid-cols-3"
      : amenPortalCount === 2
        ? "md:grid-cols-2"
        : "md:grid-cols-1 max-w-2xl"

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-50 to-slate-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-[500px] h-[500px] bg-gradient-to-br from-trading-primary/8 via-transparent to-transparent dark:from-trading-primary/15 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-[500px] h-[500px] bg-gradient-to-tr from-amen-primary/8 via-transparent to-transparent dark:from-amen-primary/15 rounded-full blur-3xl" />
      </div>

      <header className="sticky top-0 z-10 border-b bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl shadow-sm border-slate-200/50 dark:border-slate-700/50">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-5 sm:px-6 md:px-8">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-slate-700 via-slate-600 to-slate-800 dark:from-slate-600 dark:via-slate-500 dark:to-slate-700 rounded-xl shadow-lg shadow-slate-500/20 dark:shadow-slate-500/30">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100 tracking-tight">
              Panneau d&apos;Administration
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="relative mx-auto max-w-7xl p-4 sm:p-6 md:p-8 lg:p-12">
        <div className="mb-12 text-center">
          <h2 className="text-4xl md:text-5xl font-bold text-slate-900 dark:text-slate-100 mb-4 font-serif tracking-tight">
            Panneau d&apos;Administration
          </h2>
          <p className="text-slate-600 dark:text-slate-400 text-base sm:text-lg max-w-2xl mx-auto">
            Sélectionnez l&apos;activité à gérer
          </p>
        </div>

        <div className="space-y-12">
          {user.role === "ADMIN" || hasAmenGroup || permissionKeys.some((key) => key.startsWith("amen:ops:")) ? (
            <section className="rounded-2xl border border-[#1c1917] bg-[#1c1917] p-6 text-[#faf7f2] shadow-xl">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#d6d3d1]">app.amenglobal.tn</p>
              <h3 className="mt-2 text-2xl font-semibold">Application de travail Amen</h3>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#d6d3d1]">
                Gros ambulant, stock, voitures, détail, sourcing, échéances, primes et comptabilité de la société.
              </p>
              <Link href="/ops" className="mt-5 inline-flex h-12 items-center rounded-lg bg-[#faf7f2] px-5 font-semibold text-[#1c1917]">
                Ouvrir l&apos;application
              </Link>
            </section>
          ) : null}
          {hasTradingPermission ? (
            <section className="grid gap-8 md:grid-cols-2">
              <div className="group relative overflow-hidden rounded-2xl border border-trading-gray-dark/50 bg-trading-bg-card backdrop-blur-md transition-all duration-500 hover:-translate-y-2 hover:border-trading-primary/50 hover:shadow-2xl hover:shadow-trading-primary/10">
                <div className="relative p-6 pb-6">
                  <div className="flex items-center gap-4">
                    <div className="rounded-2xl bg-gradient-to-br from-trading-primary via-trading-primary-dark to-trading-primary-light p-4 text-white shadow-xl shadow-trading-primary/30">
                      <Car className="h-7 w-7" />
                    </div>
                    <h3 className="text-2xl font-semibold text-trading-text-dark group-hover:text-trading-primary transition-colors">
                      {TRADING_COMPANY_NAME}
                    </h3>
                  </div>
                </div>
                <div className="relative px-6 pb-6 space-y-6 pt-2">
                  <p className="text-sm text-trading-text-light leading-relaxed">
                    Gestion des véhicules, articles, dossiers clients et paramètres du site Trading.
                  </p>
                  <Link href="/admin/trading" className="block">
                    <button className="w-full group/btn inline-flex items-center justify-center gap-2 bg-gradient-to-r from-trading-primary via-trading-primary-dark to-trading-primary-light hover:from-trading-primary-dark hover:via-trading-primary hover:to-trading-primary-light text-white shadow-lg shadow-trading-primary/25 hover:shadow-xl font-semibold h-12 text-base hover:scale-[1.02] rounded-lg transition-all">
                      Accéder à Trading
                      <ArrowRight className="h-4 w-4 group-hover/btn:translate-x-1 transition-transform" />
                    </button>
                  </Link>
                </div>
              </div>

              {hasTradingShop ? (
                <div className="group relative overflow-hidden rounded-2xl border border-[#f05a28]/30 bg-white backdrop-blur-md transition-all duration-500 hover:-translate-y-2 hover:border-[#f05a28]/60 hover:shadow-2xl hover:shadow-[#f05a28]/10 dark:bg-[#111]">
                  <div className="relative p-6 pb-6">
                    <div className="flex items-center gap-4">
                      <div className="rounded-2xl bg-gradient-to-br from-[#f05a28] to-[#0c2340] p-4 text-white shadow-xl shadow-[#f05a28]/30">
                        <Package className="h-7 w-7" />
                      </div>
                      <h3 className="text-2xl font-semibold text-slate-900 dark:text-white group-hover:text-[#f05a28] transition-colors">
                        Tritonis Shop
                      </h3>
                    </div>
                  </div>
                  <div className="relative px-6 pb-6 space-y-6 pt-2">
                    <p className="text-sm text-slate-500 leading-relaxed">
                      Catalogue retail international — produits du monde entier sur shop.tritonis.ca.
                    </p>
                    <Link href="/admin/tritonis-shop" className="block">
                      <button className="w-full inline-flex items-center justify-center gap-2 bg-[#f05a28] hover:bg-[#d94818] text-white shadow-lg font-semibold h-12 text-base hover:scale-[1.02] rounded-lg transition-all">
                        Back-office Shop
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </Link>
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}

          {hasAmenGroup ? (
            <section>
              <div className="mb-8 flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/group/logo-a-mark.png"
                  alt=""
                  width={48}
                  height={48}
                  className="h-11 w-11 object-contain"
                />
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-400 dark:text-slate-500">
                    Groupe Amen
                  </p>
                  <h3 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
                    Trois portails métiers
                  </h3>
                </div>
              </div>

              <div className={`grid items-stretch gap-8 sm:gap-10 ${amenGridClass}`}>
                {portalAccess.fcr ? (
                  <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white backdrop-blur-md transition-all duration-500 hover:-translate-y-2 hover:border-[#4C3FE0]/45 hover:shadow-2xl hover:shadow-[#4C3FE0]/10 dark:border-slate-700 dark:bg-[#111]">
                    <div className="absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100 pointer-events-none">
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
                    </div>
                    <div className="relative h-32 overflow-hidden bg-[#020d1e]">
                      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(76,63,224,0.45),transparent_55%)]" />
                      <div className="relative flex h-full items-center px-6">
                        <img
                          src="/amen/logo/logo-full-dark.png?v=21"
                          alt="Amen Global Assistance"
                          width={1279}
                          height={638}
                          className="h-[4.75rem] w-auto max-w-[15rem] object-contain sm:max-w-[17rem]"
                        />
                      </div>
                    </div>
                    <div className="relative flex flex-1 flex-col p-6">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">
                        fcr.amenglobal.tn
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                        Sourcing & suivi automobile — dossiers, documents, CMS et paramètres FCR.
                      </p>
                      <div className="mt-auto pt-6">
                        <Link href="/admin/amen" className="block">
                          <button className="group/btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#4C3FE0] via-[#4338CA] to-[#6D63F0] text-base font-semibold text-white shadow-lg shadow-[#4C3FE0]/25 transition-all hover:scale-[1.02] hover:shadow-xl hover:shadow-[#4C3FE0]/35">
                            Accéder à FCR
                            <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" />
                          </button>
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : null}

                {portalAccess.cars ? (
                  <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white backdrop-blur-md transition-all duration-500 hover:-translate-y-2 hover:border-[#E31B23]/50 hover:shadow-2xl hover:shadow-black/10 dark:border-slate-700 dark:bg-[#111]">
                    <div className="absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100 pointer-events-none">
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
                    </div>
                    <div className="relative h-32 overflow-hidden bg-[#0A0A0A]">
                      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(227,27,35,0.28),transparent_55%)]" />
                      <div className="relative flex h-full items-center gap-3 px-6">
                        <img
                          src="/cars/logo/logo-mark-dark.png?v=3"
                          alt=""
                          width={80}
                          height={60}
                          className="h-11 w-auto object-contain"
                        />
                        <span className="h-9 w-px bg-[#E31B23]" />
                        <div>
                          <p className="font-serif text-xl tracking-[0.04em] text-white">Amen Cars</p>
                          <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.28em] text-white/50">
                            Occasion & showroom
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="relative flex flex-1 flex-col p-6">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">
                        cars.amenglobal.tn
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                        Catalogue occasion en dinars, photos et visibilité du showroom virtuel.
                      </p>
                      <div className="mt-auto pt-6">
                        <Link href="/admin/cars" className="block">
                          <button className="group/btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0A0A0A] text-base font-semibold text-white shadow-lg shadow-black/20 transition-all hover:scale-[1.02] hover:bg-[#E31B23] hover:shadow-xl">
                            Accéder à Amen Cars
                            <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" />
                          </button>
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : null}

                {portalAccess.shop ? (
                  <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white backdrop-blur-md transition-all duration-500 hover:-translate-y-2 hover:border-[#fd5300]/50 hover:shadow-2xl hover:shadow-black/10 dark:border-slate-700 dark:bg-[#111]">
                    <div className="absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100 pointer-events-none">
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
                    </div>
                    <div className="relative h-32 overflow-hidden bg-black">
                      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(57,5,200,0.45),transparent_55%)]" />
                      <div className="relative flex h-full items-center px-6">
                        <img
                          src="/shop/logo/logo-full-dark.png?v=7"
                          alt="Amen Shop"
                          width={1400}
                          height={793}
                          className="h-[4.75rem] w-auto object-contain"
                        />
                      </div>
                    </div>
                    <div className="relative flex flex-1 flex-col p-6">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">
                        shop.amenglobal.tn
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                        Gros, détail & sourcing — catalogue, demandes de devis et commandes panier.
                      </p>
                      <div className="mt-auto pt-6">
                        <Link href="/admin/gros" className="block">
                          <button className="group/btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#fd5300] text-base font-semibold text-white shadow-lg shadow-[#fd5300]/25 transition-all hover:scale-[1.02] hover:bg-[#e04800] hover:shadow-xl">
                            Accéder à Amen Shop
                            <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" />
                          </button>
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  )
}
