// Money is whole ₸ (Int). Format with ru grouping + narrow no-break space.
export function formatPrice(tenge: number): string {
  return `${tenge.toLocaleString("ru-RU").replace(/ /g, " ")} ₸`;
}

// Show a modifier delta only when non-zero (§3), signed.
export function formatDelta(delta: number): string | null {
  if (delta === 0) return null;
  const sign = delta > 0 ? "+" : "−";
  return `${sign}${formatPrice(Math.abs(delta))}`;
}
