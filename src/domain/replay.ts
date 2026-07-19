import type { Game, Hand, PlayerId } from './types';
import { faanToBase, paymentsForHand } from './scoring';
import { halfFloor } from './money';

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

/**
 * Returns base-point transfers for a single hand (same logic as paymentsForHand
 * but in base points before rate multiplication).
 */
function pointTransfersForHand(
  hand: Hand,
  game: Game,
): Array<{ fromId: PlayerId; toId: PlayerId; pts: number }> {
  if (hand.winType === 'draw') return [];

  const base = faanToBase(hand.faan);
  const winnerId = hand.winnerId as PlayerId;
  const losers = game.players.map((p) => p.id).filter((id) => id !== winnerId);

  if (hand.winType === 'self-draw') {
    return losers.map((fromId) => ({ fromId, toId: winnerId, pts: base }));
  }

  if (hand.winType === 'discard') {
    const discarderId = hand.discarderId as PlayerId;
    const effectiveMode = hand.discardMode ?? game.defaultDiscardMode;

    if (effectiveMode === 'pays-all') {
      return [{ fromId: discarderId, toId: winnerId, pts: 2 * base }];
    }

    const otherLosers = losers.filter((id) => id !== discarderId);
    const eachHalf = halfFloor(base);
    const discarderPays = 2 * base - 2 * eachHalf;

    return [
      { fromId: discarderId, toId: winnerId, pts: discarderPays },
      ...otherLosers.map((fromId) => ({ fromId, toId: winnerId, pts: eachHalf })),
    ];
  }

  return [];
}

/**
 * Pure reducer over all non-voided hands in seq order.
 * Returns net base points per player (positive = won, negative = owe).
 * Base points are derived from faanToBase — the raw point value before rate multiplication.
 */
export function computePointBalances(game: Game): Record<PlayerId, number> {
  const points: Record<PlayerId, number> = {};

  for (const player of game.players) {
    points[player.id] = 0;
  }

  const sortedHands = [...game.hands]
    .filter((h) => !h.voided)
    .sort((a, b) => a.seq - b.seq);

  for (const hand of sortedHands) {
    for (const transfer of pointTransfersForHand(hand, game)) {
      points[transfer.fromId] = (points[transfer.fromId] ?? 0) - transfer.pts;
      points[transfer.toId] = (points[transfer.toId] ?? 0) + transfer.pts;
    }
  }

  return points;
}
