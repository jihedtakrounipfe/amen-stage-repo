"use client"

import Image from "next/image"

type GrosPhoneFieldProps = {
  number: string
  onNumberChange: (value: string) => void
  placeholder?: string
}

function sanitizeNational(value: string) {
  return value.replace(/[^\d\s]/g, "").replace(/\s{2,}/g, " ")
}

/** Téléphone Amen Shop : Tunisie uniquement (+216). */
export function GrosPhoneField({
  number,
  onNumberChange,
  placeholder = "20 000 000",
}: GrosPhoneFieldProps) {
  return (
    <div className="shop-phone">
      <div className="shop-phone__shell">
        <div className="shop-phone__country shop-phone__country--fixed" aria-label="Tunisie +216">
          <Image
            src="https://flagcdn.com/w40/tn.png"
            alt=""
            width={22}
            height={16}
            unoptimized
            className="shop-phone__flag"
          />
          <span className="shop-phone__dial">+216</span>
        </div>
        <span className="shop-phone__divider" aria-hidden />
        <input
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          className="shop-phone__number"
          value={number}
          placeholder={placeholder}
          onChange={(event) => onNumberChange(sanitizeNational(event.target.value))}
        />
      </div>
    </div>
  )
}
