/**
 * Prix catalogue selon le canal et le client :
 * caisse magasin → prix client final ; client demi-grossiste → prix semi-gros ; sinon prix de gros.
 * Un prix vide retombe sur le prix de gros.
 */
export function listPrice(
  product: { sellMillimes: number; semiMillimes?: number | null; shopMillimes?: number | null },
  context: { channel?: string | null; customerCategory?: string | null },
) {
  if (context.channel === "MAGASIN" && product.shopMillimes) return product.shopMillimes
  if (context.customerCategory === "DEMI_GROS" && product.semiMillimes) return product.semiMillimes
  return product.sellMillimes
}
