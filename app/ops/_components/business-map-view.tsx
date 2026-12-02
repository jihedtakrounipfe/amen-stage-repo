"use client"

import dynamic from "next/dynamic"

export const OpsBusinessMapView = dynamic(() => import("./business-map").then((mod) => mod.OpsBusinessMap), {
  ssr: false,
  loading: () => <div className="h-[620px] animate-pulse rounded-2xl bg-slate-200/60" />,
})
