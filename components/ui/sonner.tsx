"use client"

import {
  CircleCheck,
  Info,
  LoaderCircle,
  OctagonX,
  TriangleAlert,
} from "lucide-react"
import { useTheme } from "next-themes"
import { Toaster as Sonner } from "sonner"

type ToasterProps = React.ComponentProps<typeof Sonner>

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: <CircleCheck className="h-4 w-4 text-green-600 dark:text-green-400" />,
        info: <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />,
        warning: <TriangleAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />,
        error: <OctagonX className="h-4 w-4 text-red-600 dark:text-red-400" />,
        loading: <LoaderCircle className="h-4 w-4 animate-spin text-purple-600 dark:text-purple-400" />,
      }}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton:
            "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
          success:
            "group-[.toaster]:bg-gradient-to-r group-[.toaster]:from-green-50 group-[.toaster]:to-emerald-50 group-[.toaster]:border-green-300 group-[.toaster]:text-green-900 group-[.toaster]:shadow-green-200/50 dark:group-[.toaster]:from-green-950 dark:group-[.toaster]:to-emerald-950 dark:group-[.toaster]:border-green-700 dark:group-[.toaster]:text-green-100",
          error:
            "group-[.toaster]:bg-gradient-to-r group-[.toaster]:from-red-50 group-[.toaster]:to-rose-50 group-[.toaster]:border-red-300 group-[.toaster]:text-red-900 group-[.toaster]:shadow-red-200/50 dark:group-[.toaster]:from-red-950 dark:group-[.toaster]:to-rose-950 dark:group-[.toaster]:border-red-700 dark:group-[.toaster]:text-red-100",
          warning:
            "group-[.toaster]:bg-gradient-to-r group-[.toaster]:from-amber-50 group-[.toaster]:to-yellow-50 group-[.toaster]:border-amber-300 group-[.toaster]:text-amber-900 group-[.toaster]:shadow-amber-200/50 dark:group-[.toaster]:from-amber-950 dark:group-[.toaster]:to-yellow-950 dark:group-[.toaster]:border-amber-700 dark:group-[.toaster]:text-amber-100",
          info:
            "group-[.toaster]:bg-gradient-to-r group-[.toaster]:from-blue-50 group-[.toaster]:to-cyan-50 group-[.toaster]:border-blue-300 group-[.toaster]:text-blue-900 group-[.toaster]:shadow-blue-200/50 dark:group-[.toaster]:from-blue-950 dark:group-[.toaster]:to-cyan-950 dark:group-[.toaster]:border-blue-700 dark:group-[.toaster]:text-blue-100",
          loading:
            "group-[.toaster]:bg-gradient-to-r group-[.toaster]:from-purple-50 group-[.toaster]:to-pink-50 group-[.toaster]:border-purple-300 group-[.toaster]:text-purple-900 group-[.toaster]:shadow-purple-200/50 dark:group-[.toaster]:from-purple-950 dark:group-[.toaster]:to-pink-950 dark:group-[.toaster]:border-purple-700 dark:group-[.toaster]:text-purple-100",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
