/**
 * All cent arithmetic lives here — no other file may divide or round cents.
 */

/** Multiply base points by the rate to get full payment in cents. */
export function baseToCents(base: number, rateCents: number): number {
  return base * rateCents;
}

/**
 * Floor half of a cent amount.
 * Callers assign the remainder to the discarder so totals remain zero-sum.
 */
export function halfFloor(cents: number): number {
  return Math.floor(cents / 2);
}
