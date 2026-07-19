import type { PlayerId, Transfer } from './types';

/**
 * Greedy min-transfer debt simplification.
 *
 * Repeatedly pairs the largest debtor with the largest creditor until all
 * balances are zero. Produces at most n-1 transfers.
 */
export function settle(balances: Record<PlayerId, number>): Transfer[] {
  const transfers: Transfer[] = [];

  // Build mutable lists of debtors (negative balance) and creditors (positive)
  const debtors: Array<{ id: PlayerId; amount: number }> = [];
  const creditors: Array<{ id: PlayerId; amount: number }> = [];

  for (const [id, amount] of Object.entries(balances)) {
    if (amount < 0) debtors.push({ id, amount: -amount }); // store as positive
    if (amount > 0) creditors.push({ id, amount });
  }

  // Sort descending so largest is always at the front after each step
  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  let di = 0;
  let ci = 0;

  while (di < debtors.length && ci < creditors.length) {
    const debtor = debtors[di];
    const creditor = creditors[ci];

    if (!debtor || !creditor) break;

    const settled = Math.min(debtor.amount, creditor.amount);

    transfers.push({ fromId: debtor.id, toId: creditor.id, cents: settled });

    debtor.amount -= settled;
    creditor.amount -= settled;

    if (debtor.amount === 0) di++;
    if (creditor.amount === 0) ci++;
  }

  return transfers;
}
