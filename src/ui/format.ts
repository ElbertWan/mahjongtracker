/**
 * Format cents to dollar string.
 * @param cents - Amount in cents (can be negative)
 * @returns Formatted string like "$0.10", "-$2.50", "$0.00"
 */
export function formatCents(cents: number): string {
  const isNegative = cents < 0;
  const absCents = Math.abs(cents);
  const dollars = Math.floor(absCents / 100);
  const remainingCents = absCents % 100;
  const centsPadded = String(remainingCents).padStart(2, '0');
  const sign = isNegative ? '-' : '';
  return `${sign}$${dollars}.${centsPadded}`;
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
