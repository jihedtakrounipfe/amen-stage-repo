"use client"

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react"

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: Record<string, unknown>) => string
      reset: (widgetId?: string) => void
      remove: (widgetId: string) => void
      getResponse: (widgetId?: string) => string | undefined
      isExpired: (widgetId?: string) => boolean
    }
  }
}

export type TurnstileHandle = {
  reset: () => void
  getToken: () => string | null
  isReady: () => boolean
}

export type TurnstileErrorCode = string

type TurnstileProps = {
  siteKey: string
  onVerify?: (token: string) => void
  onExpire?: () => void
  /** Called with Cloudflare error code when available (e.g. "110200"). */
  onError?: (errorCode?: TurnstileErrorCode) => void
  className?: string
}

/** Permanent config errors — retrying will never help. */
const NON_RETRYABLE = new Set([
  "110100", // invalid sitekey
  "110110", // sitekey not found
  "110200", // domain not authorized
  "400020", // invalid sitekey
  "400070", // sitekey disabled
])

function normalizeErrorCode(error: unknown): string | undefined {
  if (typeof error === "string" || typeof error === "number") {
    return String(error)
  }
  return undefined
}

function isRetryable(errorCode?: string): boolean {
  if (!errorCode) return true
  if (NON_RETRYABLE.has(errorCode)) return false
  // 110xxx other than listed above, 400xxx → usually config
  if (errorCode.startsWith("110") || errorCode.startsWith("400")) return false
  return true
}

let turnstileScriptPromise: Promise<void> | null = null

function waitForTurnstileGlobal(maxAttempts = 80): Promise<void> {
  return new Promise((resolve, reject) => {
    let attempts = 0
    const tick = () => {
      if (window.turnstile) return resolve()
      attempts += 1
      if (attempts >= maxAttempts) {
        reject(new Error("Turnstile not available"))
        return
      }
      setTimeout(tick, 50)
    }
    tick()
  })
}

function loadTurnstileScript(): Promise<void> {
  if (turnstileScriptPromise) return turnstileScriptPromise

  turnstileScriptPromise = new Promise((resolve, reject) => {
    if (typeof window === "undefined") return resolve()
    if (window.turnstile) return resolve()

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="challenges.cloudflare.com/turnstile/v0/api.js"]'
    )

    if (existing) {
      if (window.turnstile) return resolve()
      existing.addEventListener(
        "load",
        () => {
          waitForTurnstileGlobal().then(resolve).catch(reject)
        },
        { once: true }
      )
      existing.addEventListener(
        "error",
        () => reject(new Error("Failed to load Turnstile script")),
        { once: true }
      )
      void waitForTurnstileGlobal().then(resolve).catch(() => undefined)
      return
    }

    const script = document.createElement("script")
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
    script.async = true
    script.defer = true
    script.onload = () => {
      waitForTurnstileGlobal().then(resolve).catch(reject)
    }
    script.onerror = () => reject(new Error("Failed to load Turnstile script"))
    document.head.appendChild(script)
  })

  return turnstileScriptPromise
}

/** Skip React Strict Mode double-mount so only one widget is created. */
const RENDER_DEFER_MS = 200

export const Turnstile = forwardRef<TurnstileHandle, TurnstileProps>(function Turnstile(
  { siteKey, onVerify, onExpire, onError, className },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const retryCountRef = useRef(0)
  const onVerifyRef = useRef(onVerify)
  const onExpireRef = useRef(onExpire)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    onVerifyRef.current = onVerify
    onExpireRef.current = onExpire
    onErrorRef.current = onError
  }, [onVerify, onExpire, onError])

  useImperativeHandle(ref, () => ({
    reset: () => {
      onExpireRef.current?.()
      retryCountRef.current = 0
      if (widgetIdRef.current && window.turnstile?.reset) {
        window.turnstile.reset(widgetIdRef.current)
      }
    },
    getToken: () => {
      if (!widgetIdRef.current || !window.turnstile?.getResponse) return null
      if (window.turnstile.isExpired?.(widgetIdRef.current)) return null
      const token = window.turnstile.getResponse(widgetIdRef.current)
      return token?.trim() ? token : null
    },
    isReady: () => {
      if (!widgetIdRef.current || !window.turnstile?.getResponse) return false
      if (window.turnstile.isExpired?.(widgetIdRef.current)) return false
      return Boolean(window.turnstile.getResponse(widgetIdRef.current)?.trim())
    },
  }))

  useEffect(() => {
    let cancelled = false
    let widgetId: string | null = null
    let retryTimer: ReturnType<typeof setTimeout> | null = null

    const startTimer = setTimeout(async () => {
      if (cancelled) return

      try {
        await loadTurnstileScript()
        if (cancelled || !containerRef.current || !window.turnstile) return

        containerRef.current.replaceChildren()

        widgetId = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          // Never let Cloudflare loop forever on config errors (110200…).
          retry: "never",
          "refresh-expired": "auto",
          callback: (token: unknown) => {
            if (cancelled) return
            retryCountRef.current = 0
            if (typeof token === "string") onVerifyRef.current?.(token)
          },
          "expired-callback": () => {
            if (cancelled) return
            onExpireRef.current?.()
          },
          "error-callback": (error: unknown) => {
            if (cancelled) return
            const code = normalizeErrorCode(error)

            // One silent retry only for transient challenge failures (600*).
            if (
              isRetryable(code) &&
              retryCountRef.current < 1 &&
              widgetId &&
              window.turnstile?.reset
            ) {
              retryCountRef.current += 1
              retryTimer = setTimeout(() => {
                if (!cancelled && widgetId && window.turnstile?.reset) {
                  window.turnstile.reset(widgetId)
                }
              }, 500)
              return
            }

            onErrorRef.current?.(code)
          },
        })
        widgetIdRef.current = widgetId
      } catch {
        if (!cancelled) onErrorRef.current?.()
      }
    }, RENDER_DEFER_MS)

    return () => {
      cancelled = true
      clearTimeout(startTimer)
      if (retryTimer) clearTimeout(retryTimer)
      onExpireRef.current?.()
      widgetIdRef.current = null
      if (widgetId && window.turnstile?.remove) {
        window.turnstile.remove(widgetId)
      }
    }
  }, [siteKey])

  return <div ref={containerRef} className={className} />
})
