"use client"

import { Clock, CheckCircle2, AlertCircle, Info } from "lucide-react"
import { cn } from "@/lib/utils"

interface TimelineEvent {
  id: string
  type: "info" | "success" | "warning" | "error"
  title: string
  description?: string
  date: Date
  user?: string
}

interface TimelineEventsProps {
  events: TimelineEvent[]
  className?: string
}

const eventIcons = {
  info: Info,
  success: CheckCircle2,
  warning: AlertCircle,
  error: AlertCircle,
}

const eventColors = {
  info: "text-amen-primary bg-amen-primary/10 border-amen-primary/30",
  success: "text-green-600 bg-green-50 border-green-200",
  warning: "text-orange-600 bg-orange-50 border-orange-200",
  error: "text-red-600 bg-red-50 border-red-200",
}

export function TimelineEvents({ events, className }: TimelineEventsProps) {
  if (events.length === 0) {
    return (
      <div className={cn("text-center py-8 text-amen-text-light", className)}>
        <Clock className="h-8 w-8 mx-auto mb-2 text-amen-text-soft" />
        <p>Aucun événement enregistré</p>
      </div>
    )
  }

  return (
    <div className={cn("space-y-4", className)}>
      {events.map((event, index) => {
        const Icon = eventIcons[event.type]
        const isLast = index === events.length - 1

        return (
          <div key={event.id} className="relative flex gap-4">
            {/* Timeline line */}
            {!isLast && (
              <div className="absolute left-6 top-12 bottom-0 w-0.5 bg-amen-gray-dark" />
            )}

            {/* Icon */}
            <div className={cn(
              "flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center border-2",
              eventColors[event.type]
            )}>
              <Icon className="h-5 w-5" />
            </div>

            {/* Content */}
            <div className="flex-1 pb-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <h4 className="font-semibold text-amen-text-dark mb-1">{event.title}</h4>
                  {event.description && (
                    <p className="text-sm text-amen-text-light mb-2">{event.description}</p>
                  )}
                  <div className="flex items-center gap-2 text-xs text-amen-text-soft">
                    <Clock className="h-3 w-3" />
                    <span>{new Date(event.date).toLocaleString("fr-FR")}</span>
                    {event.user && (
                      <>
                        <span>•</span>
                        <span>{event.user}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}


