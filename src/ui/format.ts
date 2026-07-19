/**
 * Format cents to dollar string.
 * @param cents - Amount in cents (can be negative)
 * @returns Formatted string like "$0.10", "-$2.50", "$0.00"
 */
export function formatCents(cents: number): string {
  const isNegative = cents < 0;
  const absCents = Math.abs(cents);
  const dollars = (absCents / 100).toFixed(2);
  const sign = isNegative ? '-' : '';
  return `${sign}$${dollars}`;
}

/**
 * Format a signed delta with explicit +/- prefix.
 * @param cents - Delta in cents
 * @returns Formatted string like "+$0.10", "-$2.50", "$0.00"
 */
export function formatDelta(cents: number): string {
  if (cents > 0) return `+${formatCents(cents)}`;
  return formatCents(cents);
}
