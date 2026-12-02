"use client"

import { 
  MessageSquare, 
  Search, 
  ArrowRight, 
  CreditCard, 
  Truck, 
  FileCheck, 
  Key,
  CheckCircle2,
  Clock,
  AlertCircle
} from "lucide-react"
import { cn } from "@/lib/utils"
import { DossierStep } from "@prisma/client"

interface DossierStepperProps {
  currentStep?: DossierStep | null
  dossierId?: string
  className?: string
  showLabels?: boolean
}

const stepOrder: DossierStep[] = [
  DossierStep.CONSEIL,
  DossierStep.SOURCING,
  DossierStep.TRANSFERT,
  DossierStep.TRANSIT,
  DossierStep.HOMOLOGATION,
  DossierStep.LIVRAISON,
]

const stepConfig = {
  [DossierStep.CONSEIL]: {
    icon: MessageSquare,
    label: "Conseil",
    color: "from-amen-primary to-amen-primary-light",
  },
  [DossierStep.SOURCING]: {
    icon: Search,
    label: "Sourcing",
    color: "from-amen-primary-light to-amen-accent",
  },
  [DossierStep.TRANSFERT]: {
    icon: CreditCard,
    label: "Transfert",
    color: "from-amen-accent to-amen-accent-light",
  },
  [DossierStep.TRANSIT]: {
    icon: Truck,
    label: "Transit",
    color: "from-amen-accent-light to-amen-primary-soft",
  },
  [DossierStep.HOMOLOGATION]: {
    icon: FileCheck,
    label: "Homologation",
    color: "from-amen-primary-soft to-amen-accent-soft",
  },
  [DossierStep.LIVRAISON]: {
    icon: Key,
    label: "Livraison",
    color: "from-amen-accent-soft to-amen-primary",
  },
}

export function DossierStepper({ 
  currentStep, 
  dossierId,
  className,
  showLabels = true 
}: DossierStepperProps) {
  const currentIndex = currentStep ? stepOrder.indexOf(currentStep) : -1

  const getStepStatus = (index: number) => {
    if (currentIndex === -1) return "pending"
    if (index < currentIndex) return "completed"
    if (index === currentIndex) return "active"
    return "pending"
  }

  return (
    <div className={cn("w-full", className)}>
      <div className="flex items-center justify-between relative">
        {/* Connection line */}
        <div className="absolute top-6 left-0 right-0 h-0.5 bg-amen-gray-dark -z-10" />
        
        {stepOrder.map((step, index) => {
          const config = stepConfig[step]
          const Icon = config.icon
          const status = getStepStatus(index)
          const isCompleted = status === "completed"
          const isActive = status === "active"
          const isPending = status === "pending"

          return (
            <div key={step} className="flex flex-col items-center flex-1 relative z-10">
              {/* Step circle */}
              <div className="relative">
                <div
                  className={cn(
                    "w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300",
                    isCompleted && "bg-gradient-to-br " + config.color + " shadow-lg",
                    isActive && "bg-gradient-to-br " + config.color + " shadow-xl scale-110",
                    isPending && "bg-amen-gray-dark border-2 border-amen-gray-dark"
                  )}
                  style={isPending ? { filter: "blur(4px)" } : undefined}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="h-6 w-6 text-white" />
                  ) : isActive ? (
                    <Icon className="h-6 w-6 text-white" />
                  ) : (
                    <Icon className="h-6 w-6 text-amen-text-soft" />
                  )}
                </div>
                {isActive && (
                  <div className="absolute inset-0 rounded-full bg-amen-primary/20 animate-ping" />
                )}
              </div>

              {/* Step label */}
              {showLabels && (
                <div className="mt-3 text-center">
                  <div
                    className={cn(
                      "text-xs font-semibold transition-colors",
                      isCompleted && "text-amen-primary",
                      isActive && "text-amen-primary font-bold",
                      isPending && "text-amen-text-soft"
                    )}
                  >
                    {config.label}
                  </div>
                </div>
              )}

              {/* Connection arrow (except last) */}
              {index < stepOrder.length - 1 && (
                <div className="absolute top-6 left-[calc(50%+24px)] right-0 h-0.5 -z-10">
                  <div
                    className={cn(
                      "h-full transition-all duration-500",
                      isCompleted && "bg-gradient-to-r " + config.color,
                      isActive && "bg-gradient-to-r " + config.color,
                      isPending && "bg-amen-gray-dark"
                    )}
                    style={{ width: isCompleted || isActive ? "100%" : "0%" }}
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}


