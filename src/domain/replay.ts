import type { Game, PlayerId } from './types';
import { paymentsForHand } from './scoring';

/**
 * Pure reducer over all non-voided hands in seq order.
 * Returns net cents per player (positive = won, negative = owe).
 */
export function computeBalances(game: Game): Record<PlayerId, number> {
  const balances: Record<PlayerId, number> = {};

  for (const player of game.players) {
    balances[player.id] = 0;
  }

  const sortedHands = [...game.hands]
    .filter((h) => !h.voided)
    .sort((a, b) => a.seq - b.seq);

  for (const hand of sortedHands) {
    for (const payment of paymentsForHand(hand, game)) {
      balances[payment.fromId] = (balances[payment.fromId] ?? 0) - payment.cents;
      balances[payment.toId] = (balances[payment.toId] ?? 0) + payment.cents;
    }
  }

  return balances;
}
