"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import {
  SHOP_CART_STORAGE_KEY,
  parseShopCart,
  shopCartItemCount,
  type ShopCartLine,
} from "@/lib/shop-cart"
import { fetchShopCartProduct, lookupShopCartProducts } from "@/lib/shop-cart-api"

type ShopCartContextValue = {
  lines: ShopCartLine[]
  itemCount: number
  isReady: boolean
  addItem: (productId: string, quantity?: number) => Promise<boolean>
  setQuantity: (productId: string, quantity: number) => void
  removeItem: (productId: string) => void
  clearCart: () => void
}

const ShopCartContext = createContext<ShopCartContextValue | null>(null)

function persist(lines: ShopCartLine[]) {
  localStorage.setItem(SHOP_CART_STORAGE_KEY, JSON.stringify(lines))
}

export function ShopCartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<ShopCartLine[]>([])
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function hydrate() {
      const stored = parseShopCart(localStorage.getItem(SHOP_CART_STORAGE_KEY))
      if (!stored.length) {
        if (!cancelled) {
          setLines([])
          setIsReady(true)
        }
        return
      }

      const lookups = await lookupShopCartProducts(stored.map((line) => line.productId))
      if (cancelled) return

      const byId = new Map(lookups.map((row) => [row.id, row]))
      const valid = stored.filter((line) => {
        const row = byId.get(line.productId)
        if (!row) return false
        if (row.status === "error") return true
        return row.status === "ok" && row.product.channel === "retail"
      })
      const droppedMissing = valid.length !== stored.length
      if (droppedMissing) persist(valid)

      setLines(valid)
      setIsReady(true)
    }

    hydrate()
    return () => {
      cancelled = true
    }
  }, [])

  const commit = useCallback((updater: (prev: ShopCartLine[]) => ShopCartLine[]) => {
    setLines((prev) => {
      const next = updater(prev)
      persist(next)
      return next
    })
  }, [])

  const addItem = useCallback(
    async (productId: string, quantity = 1) => {
      const product = await fetchShopCartProduct(productId)
      if (!product || product.channel !== "retail") return false

      const qty = Math.min(99, Math.max(1, Math.floor(quantity)))
      commit((prev) => {
        const existing = prev.find((line) => line.productId === productId)
        if (existing) {
          return prev.map((line) =>
            line.productId === productId
              ? { ...line, quantity: Math.min(99, line.quantity + qty) }
              : line,
          )
        }
        return [...prev, { productId, quantity: qty }]
      })
      return true
    },
    [commit],
  )

  const setQuantity = useCallback(
    (productId: string, quantity: number) => {
      const qty = Math.min(99, Math.max(1, Math.floor(quantity)))
      commit((prev) =>
        prev.map((line) => (line.productId === productId ? { ...line, quantity: qty } : line)),
      )
    },
    [commit],
  )

  const removeItem = useCallback(
    (productId: string) => {
      commit((prev) => prev.filter((line) => line.productId !== productId))
    },
    [commit],
  )

  const clearCart = useCallback(() => {
    commit(() => [])
  }, [commit])

  const value = useMemo(
    () => ({
      lines,
      itemCount: shopCartItemCount(lines),
      isReady,
      addItem,
      setQuantity,
      removeItem,
      clearCart,
    }),
    [lines, isReady, addItem, setQuantity, removeItem, clearCart],
  )

  return <ShopCartContext.Provider value={value}>{children}</ShopCartContext.Provider>
}

export function useShopCart() {
  const context = useContext(ShopCartContext)
  if (!context) throw new Error("useShopCart must be used within ShopCartProvider")
  return context
}
