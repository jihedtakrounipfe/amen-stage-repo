import { headers } from "next/headers"
import { isCarsPublicHost, toCarsPublicPath } from "@/lib/cars-host"

export async function carsPath(path: string) {
  const host = (await headers()).get("host")
  return toCarsPublicPath(path, isCarsPublicHost(host))
}

export async function isCarsRequest() {
  const host = (await headers()).get("host")
  return isCarsPublicHost(host)
}
