"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { updateTritonisShopIssueStatus } from "@/app/actions/tritonis-shop-issues-admin"
import { SHOP_ISSUE_STATUS_LABEL } from "@/lib/tritonis-shop-issues"
import type { TritonisShopIssueStatus } from "@prisma/client"

export function TritonisShopIssueStatusForm({
  id,
  status,
}: {
  id: string
  status: TritonisShopIssueStatus
}) {
  const router = useRouter()
  const [pending, start] = useTransition()

  function save(formData: FormData) {
    start(async () => {
      await updateTritonisShopIssueStatus(formData)
      router.refresh()
    })
  }

  return (
    <form action={save} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <select
        name="status"
        defaultValue={status}
        className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
      >
        {(Object.keys(SHOP_ISSUE_STATUS_LABEL) as TritonisShopIssueStatus[]).map((value) => (
          <option key={value} value={value}>
            {SHOP_ISSUE_STATUS_LABEL[value]}
          </option>
        ))}
      </select>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-[#f05a28] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
      >
        {pending ? "…" : "OK"}
      </button>
    </form>
  )
}
