"use client"

import dynamic from "next/dynamic"

export const TourMapView = dynamic(() => import("./tour-map").then((mod) => mod.TourMap), {
  ssr: false,
  loading: () => <div className="h-[440px] animate-pulse bg-slate-200/60" />,
})
