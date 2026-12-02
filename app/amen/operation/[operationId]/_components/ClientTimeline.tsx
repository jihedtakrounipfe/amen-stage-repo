"use client"

import { Progress } from "@/components/ui/progress"
import { CheckCircle2, Circle, Clock } from "lucide-react"
import { cn } from "@/lib/utils"

interface TimelineStep {
  key: string
  label: string
  description: string
}

interface ClientTimelineProps {
  steps: readonly TimelineStep[]
  currentStep: string
  progress: number
  completedText?: string
}

export function ClientTimeline({ steps, currentStep, progress, completedText = "complété" }: ClientTimelineProps) {
  const currentStepIndex = steps.findIndex((step) => step.key === currentStep)

  return (
    <div className="space-y-6">
      {/* Progress bar */}
      <div className="space-y-2">
        <Progress value={progress} className="h-3" />
        <p className="text-sm text-gray-600">
          {Math.round(progress)}% {completedText}
        </p>
      </div>

      {/* Timeline steps */}
      <div className="relative">
        {/* Vertical line */}
        <div className="absolute left-6 top-0 h-full w-0.5 bg-gray-200" />

        <div className="space-y-8">
          {steps.map((step, index) => {
            const isCompleted = index < currentStepIndex
            const isCurrent = index === currentStepIndex
            const isUpcoming = index > currentStepIndex

            return (
              <div key={step.key} className="relative flex items-start gap-4">
                {/* Step indicator */}
                <div
                  className={cn(
                    "relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 transition-all",
                    isCompleted && "border-amen-primary bg-amen-primary",
                    isCurrent && "border-amen-primary bg-amen-primary/10",
                    isUpcoming && "border-gray-300 bg-white"
                  )}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="h-6 w-6 text-white" />
                  ) : isCurrent ? (
                    <Clock className="h-6 w-6 text-amen-primary" />
                  ) : (
                    <Circle className="h-6 w-6 text-gray-300" />
                  )}
                </div>

                {/* Step content */}
                <div
                  className={cn(
                    "flex-1 space-y-1 pt-2",
                    isCompleted && "text-amen-primary",
                    isCurrent && "text-amen-primary",
                    isUpcoming && "text-gray-400"
                  )}
                >
                  <h3
                    className={cn(
                      "text-lg font-semibold",
                      isCompleted && "text-amen-primary",
                      isCurrent && "text-amen-primary",
                      isUpcoming && "text-gray-400"
                    )}
                  >
                    {step.label}
                  </h3>
                  <p className="text-sm text-gray-600">{step.description}</p>
                  {isCurrent && (
                    <p className="text-xs font-medium text-amen-primary">
                      En cours...
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
