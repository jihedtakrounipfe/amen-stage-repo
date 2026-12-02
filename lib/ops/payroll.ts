import type { PayrollConfig } from "@/lib/ops/config"

export function irppAnnualMillimes(taxableAnnualMillimes: number, config: PayrollConfig): number {
  const taxable = Math.max(0, taxableAnnualMillimes - config.familyDeductionAnnualMillimes)
  let remainingBaseStart = 0
  let tax = 0
  for (const bracket of config.brackets) {
    const cap = bracket.upToMillimes ?? taxable
    const slice = Math.max(0, Math.min(taxable, cap) - remainingBaseStart)
    tax += Math.round((slice * bracket.rateBp) / 10_000)
    remainingBaseStart = cap
    if (bracket.upToMillimes == null || taxable <= bracket.upToMillimes) break
  }
  return tax
}

export type PayslipDraft = {
  grossMillimes: number
  cnssEmployeeMillimes: number
  taxableMillimes: number
  irppMillimes: number
  netMillimes: number
  employerMillimes: number
  cnssEmployerMillimes: number
}

export function draftPayslip(baseMillimes: number, bonusMillimes: number, config: PayrollConfig): PayslipDraft {
  const gross = Math.max(0, Math.round(baseMillimes) + Math.max(0, Math.round(bonusMillimes)))
  const ceiling = config.cnssCeilingMillimes
  const cnssBase = ceiling == null ? gross : Math.min(gross, ceiling)
  const cnssEmployee = Math.round((cnssBase * config.cnssEmployeeBp) / 10_000)
  const cnssEmployer = Math.round((cnssBase * config.cnssEmployerBp) / 10_000)
  const tfp = Math.round((gross * config.tfpBp) / 10_000)
  const foprolos = Math.round((gross * config.foprolosBp) / 10_000)
  const taxableMonthly = Math.max(0, gross - cnssEmployee)
  const irpp = Math.round(irppAnnualMillimes(taxableMonthly * 12, config) / 12)
  const net = gross - cnssEmployee - irpp
  return {
    grossMillimes: gross,
    cnssEmployeeMillimes: cnssEmployee,
    taxableMillimes: taxableMonthly,
    irppMillimes: irpp,
    netMillimes: net,
    employerMillimes: cnssEmployer + tfp + foprolos,
    cnssEmployerMillimes: cnssEmployer,
  }
}
