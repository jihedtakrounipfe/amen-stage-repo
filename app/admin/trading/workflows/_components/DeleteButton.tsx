"use client"

import { MouseEvent } from "react"

interface DeleteButtonProps {
  confirmMessage: string
  className?: string
  title?: string
  children: React.ReactNode
}

export function DeleteButton({
  confirmMessage,
  className,
  title,
  children,
}: DeleteButtonProps) {
  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (!confirm(confirmMessage)) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  return (
    <button
      type="submit"
      className={className}
      title={title}
      onClick={handleClick}
    >
      {children}
    </button>
  )
}

