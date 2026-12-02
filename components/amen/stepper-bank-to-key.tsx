"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { 
  MessageSquare, 
  Search, 
  ArrowRight, 
  CreditCard, 
  Truck, 
  FileCheck, 
  Key 
} from "lucide-react"

export function StepperBankToKey() {
  const t = useTranslations('amen.stepper')
  const [activeStep, setActiveStep] = useState(0)
  const [isVisible, setIsVisible] = useState(false)
  const sectionRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
        }
      },
      { threshold: 0.2 }
    )

    const currentSection = sectionRef.current
    if (currentSection) {
      observer.observe(currentSection)
    }

    return () => {
      if (currentSection) {
        observer.unobserve(currentSection)
      }
    }
  }, [])

  useEffect(() => {
    if (!isVisible) return

    const interval = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % 6)
    }, 3000)

    return () => clearInterval(interval)
  }, [isVisible])

  const steps = [
    {
      icon: MessageSquare,
      title: t('steps.conseil.title'),
      description: t('steps.conseil.description'),
      color: "from-amen-primary to-amen-primary-light",
    },
    {
      icon: Search,
      title: t('steps.sourcing.title'),
      description: t('steps.sourcing.description'),
      color: "from-amen-primary-light to-amen-accent",
    },
    {
      icon: CreditCard,
      title: t('steps.transfert.title'),
      description: t('steps.transfert.description'),
      color: "from-amen-accent to-amen-accent-light",
    },
    {
      icon: Truck,
      title: t('steps.transit.title'),
      description: t('steps.transit.description'),
      color: "from-amen-accent-light to-amen-primary-soft",
    },
    {
      icon: FileCheck,
      title: t('steps.homologation.title'),
      description: t('steps.homologation.description'),
      color: "from-amen-primary-soft to-amen-accent-soft",
    },
    {
      icon: Key,
      title: t('steps.livraison.title'),
      description: t('steps.livraison.description'),
      color: "from-amen-accent-soft to-amen-primary",
    },
  ]

  return (
    <section ref={sectionRef} className="py-20 px-4 bg-amen-bg-soft relative overflow-hidden">
      <div className="mx-auto max-w-7xl">
        <div className="text-center mb-16">
          {t.has("comingSoonBadge") && (
            <div className="mb-4 inline-flex items-center rounded-full bg-amber-500/15 px-4 py-2">
              <span className="text-xs font-bold uppercase tracking-wide text-amber-900 dark:text-amber-200">
                {t("comingSoonBadge")}
              </span>
            </div>
          )}
          <h2 className="text-4xl md:text-5xl font-bold text-amen-primary mb-4 font-serif">
            {t('title')}
          </h2>
          <p className="text-lg text-amen-text-light max-w-2xl mx-auto">
            {t('subtitle')}
          </p>
        </div>

        {/* Desktop Stepper */}
        <div className="hidden lg:block">
          <div className="relative">
            {/* Connection Line */}
            <div className="absolute top-24 left-0 right-0 h-1 bg-amen-gray-dark z-0">
              <div
                className="h-full bg-gradient-to-r from-amen-primary via-amen-primary-light to-amen-primary transition-all duration-1000 ease-in-out"
                style={{
                  width: isVisible ? `${((activeStep + 1) / 6) * 100}%` : '0%',
                }}
              />
            </div>

            {/* Steps */}
            <div className="relative z-10 grid grid-cols-6 gap-4">
              {steps.map((step, index) => {
                const Icon = step.icon
                const isActive = index === activeStep
                const isCompleted = index < activeStep

                const shouldBlur = !isActive && !isCompleted

                return (
                  <div
                    key={index}
                    className="flex flex-col items-center cursor-pointer"
                    onClick={() => setActiveStep(index)}
                  >
                    {/* Step Circle */}
                    {shouldBlur ? (
                      <div
                        className="relative w-48 h-48 rounded-full bg-amen-gray-dark scale-100 shadow-md opacity-50 transition-all duration-500"
                        style={{
                          filter: 'blur(12px)',
                          WebkitFilter: 'blur(12px)',
                        }}
                      >
                        <div className="absolute inset-0 rounded-full bg-white/10" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Icon className="h-12 w-12 text-amen-text-soft transition-all duration-500" />
                        </div>
                      </div>
                    ) : (
                      <div
                        className={`relative w-48 h-48 rounded-full flex items-center justify-center transition-all duration-500 ${
                          isActive
                            ? 'bg-gradient-to-br ' + step.color + ' scale-110 shadow-2xl shadow-amen-primary/50'
                            : 'bg-gradient-to-br ' + step.color + ' scale-100 shadow-lg shadow-amen-primary/30'
                        }`}
                        style={{
                          filter: 'none',
                          WebkitFilter: 'none',
                        }}
                      >
                        <div className="absolute inset-0 rounded-full bg-white/10" />
                        <Icon
                          className={`h-12 w-12 transition-all duration-500 text-white relative z-10`}
                          style={{
                            filter: 'none',
                            WebkitFilter: 'none',
                          }}
                        />
                        {isCompleted && (
                          <div 
                            className="absolute -bottom-2 -right-2 w-8 h-8 bg-amen-primary rounded-full flex items-center justify-center text-white text-sm font-bold shadow-lg z-10"
                            style={{
                              filter: 'none',
                              WebkitFilter: 'none',
                            }}
                          >
                            ✓
                          </div>
                        )}
                      </div>
                    )}

                    {/* Step Content */}
                    {shouldBlur ? (
                      <div
                        className="mt-6 text-center transition-all duration-500 opacity-40 translate-y-2"
                        style={{
                          filter: 'blur(6px)',
                          WebkitFilter: 'blur(6px)',
                        }}
                      >
                        <h3 className="text-lg font-semibold text-amen-text-dark mb-2">
                          {step.title}
                        </h3>
                        <p className="text-sm text-amen-text-light leading-relaxed">
                          {step.description}
                        </p>
                      </div>
                    ) : (
                      <div
                        className={`mt-6 text-center transition-all duration-500 ${
                          isActive
                            ? 'opacity-100 translate-y-0'
                            : 'opacity-70 translate-y-2'
                        }`}
                      >
                        <h3 className="text-lg font-semibold text-amen-text-dark mb-2">
                          {step.title}
                        </h3>
                        <p className="text-sm text-amen-text-light leading-relaxed">
                          {step.description}
                        </p>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Mobile/Tablet Stepper */}
        <div className="lg:hidden">
          <div className="space-y-8">
            {steps.map((step, index) => {
              const Icon = step.icon
              const isActive = index === activeStep

              return (
                <div
                  key={index}
                  className={`flex items-start gap-6 p-6 rounded-2xl transition-all duration-500 ${
                    isActive
                      ? 'bg-gradient-to-br ' + step.color + ' text-white shadow-xl scale-105'
                      : 'bg-amen-bg-card border border-amen-gray-dark'
                  }`}
                  onClick={() => setActiveStep(index)}
                >
                  <div
                    className={`flex-shrink-0 w-16 h-16 rounded-full flex items-center justify-center transition-all duration-500 ${
                      isActive
                        ? 'bg-white/20 backdrop-blur-sm'
                        : 'bg-amen-gray-dark'
                    }`}
                  >
                    <Icon
                      className={`h-8 w-8 ${
                        isActive ? 'text-white' : 'text-amen-primary'
                      }`}
                    />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className={`text-sm font-semibold ${
                          isActive ? 'text-white/80' : 'text-amen-text-soft'
                        }`}
                      >
                        {t('step')} {index + 1}
                      </span>
                      {index < activeStep && (
                        <span className="text-amen-primary text-sm">✓</span>
                      )}
                    </div>
                    <h3
                      className={`text-xl font-semibold mb-2 ${
                        isActive ? 'text-white' : 'text-amen-text-dark'
                      }`}
                    >
                      {step.title}
                    </h3>
                    <p
                      className={`text-sm leading-relaxed ${
                        isActive ? 'text-white/90' : 'text-amen-text-light'
                      }`}
                    >
                      {step.description}
                    </p>
                  </div>
                  {index < steps.length - 1 && (
                    <ArrowRight
                      className={`h-6 w-6 flex-shrink-0 ${
                        isActive ? 'text-white/50' : 'text-amen-text-soft'
                      }`}
                    />
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

