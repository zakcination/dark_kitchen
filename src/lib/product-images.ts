// Cut-out (transparent, tightly trimmed) product thumbnails by SKU — the seeded
// photography set. Cart lines only carry a SKU, so thumbnails resolve through
// this map; unknown SKUs simply render without a photo.
const CUT_BY_SKU: Record<string, string> = {
  NOMER_1: "nomer_1.webp",
  NOMER_3_CHICKEN: "nomer_3_chicken.webp",
  NOMER_3_SALMON: "nomer_3_salmon.webp",
  SYRNIKI: "syrniki.webp",
};

export function cutImageForSku(sku: string): string | undefined {
  const file = CUT_BY_SKU[sku];
  return file ? `/menu/cut/${file}` : undefined;
}
