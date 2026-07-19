import type { Game, Hand, Payment, PlayerId, ValidationError } from './types';
import { baseToCents, halfFloor } from './money';

// Table-driven faan → base points lookup
const FAAN_TABLE: readonly number[] = [
  1,   // 0
  2,   // 1
  4,   // 2
  8,   // 3
  16,  // 4
  32,  // 5
  64,  // 6
  128, // 7
  128, // 8
  128, // 9
];

const VALID_WIN_TYPES = new Set<string>(['self-draw', 'discard', 'draw']);
const VALID_DISCARD_MODES = new Set<string | null>(['pays-all', 'split', null]);

export function faanToBase(faan: number): number {
  if (faan <= 9) return FAAN_TABLE[faan] ?? 128;
  return 256;
}

export function paymentsForHand(hand: Hand, game: Game): Payment[] {
  if (hand.winType === 'draw') return [];

  const base = faanToBase(hand.faan);
  const full = baseToCents(base, game.rateCents);
  const winnerId = hand.winnerId as PlayerId;
  const losers = game.players
    .map((p) => p.id)
    .filter((id) => id !== winnerId);

  if (hand.winType === 'self-draw') {
    return losers.map((fromId) => ({ fromId, toId: winnerId, cents: full }));
  }

  if (hand.winType === 'discard') {
    const discarderId = hand.discarderId as PlayerId;
    const effectiveMode = hand.discardMode ?? game.defaultDiscardMode;

    if (effectiveMode === 'pays-all') {
      return [{ fromId: discarderId, toId: winnerId, cents: 2 * full }];
    }

    // split: two non-discard losers each pay halfFloor(full);
    // discarder pays the remainder so winner gets exactly 2*full
    const otherLosers = losers.filter((id) => id !== discarderId);
    const eachHalf = halfFloor(full);
    const discarderPays = 2 * full - 2 * eachHalf;

    return [
      { fromId: discarderId, toId: winnerId, cents: discarderPays },
      ...otherLosers.map((fromId) => ({ fromId, toId: winnerId, cents: eachHalf })),
    ];
  }

  // Defense-in-depth: should never reach here after validateHand
  throw new Error(`Invalid winType: ${String(hand.winType)}`);
}

/**
 * Compute the net delta (in cents) for each player in a hand.
 * @param hand - The hand to analyze
 * @param game - The game context
 * @returns Record mapping PlayerId to delta in cents (positive = gain, negative = loss)
 */
export function deltaPerPlayer(hand: Hand, game: Game): Record<PlayerId, number> {
  const deltas: Record<PlayerId, number> = {};

  // Initialize all players to 0
  for (const player of game.players) {
    deltas[player.id] = 0;
  }

  // Apply payments
  const payments = paymentsForHand(hand, game);
  for (const payment of payments) {
    deltas[payment.fromId] -= payment.cents;
    deltas[payment.toId] += payment.cents;
  }

  return deltas;
}

export function validateHand(
  hand: Hand,
  game: Game,
): ValidationError[] {
  const errors: ValidationError[] = [];
  const playerIds = new Set(game.players.map((p) => p.id));

  // Validate winType first — other checks branch on it
  if (!VALID_WIN_TYPES.has(hand.winType as string)) {
    errors.push({ field: 'winType', message: `winType must be 'self-draw', 'discard', or 'draw'` });
    // Can't safely branch further without a valid winType
    return errors;
  }

  // Validate discardMode
  if (!VALID_DISCARD_MODES.has(hand.discardMode as string | null)) {
    errors.push({ field: 'discardMode', message: `discardMode must be 'pays-all', 'split', or null` });
  }

  // Validate faan
  if (
    typeof hand.faan !== 'number' ||
    !Number.isFinite(hand.faan) ||
    !Number.isInteger(hand.faan) ||
    hand.faan < 0
  ) {
    errors.push({ field: 'faan', message: 'faan must be a non-negative integer' });
  } else if (hand.winType !== 'draw' && hand.faan < game.minFaan) {
    errors.push({ field: 'faan', message: `faan must be >= ${game.minFaan}` });
  }

  // Validate rateCents (passed via game)
  if (
    typeof game.rateCents !== 'number' ||
    !Number.isFinite(game.rateCents) ||
    !Number.isInteger(game.rateCents) ||
    game.rateCents < 0
  ) {
    errors.push({ field: 'rateCents', message: 'rateCents must be a non-negative integer' });
  }

  if (hand.winType === 'draw') {
    if (hand.winnerId !== null) {
      errors.push({ field: 'winnerId', message: 'draw must have null winnerId' });
    }
    if (hand.discarderId !== null) {
      errors.push({ field: 'discarderId', message: 'draw must have null discarderId' });
    }
    return errors;
  }

  // self-draw / discard require a valid winnerId
  if (hand.winnerId === null || !playerIds.has(hand.winnerId)) {
    errors.push({ field: 'winnerId', message: 'winnerId must be a player in this game' });
  }

  if (hand.winType === 'self-draw') {
    // discarderId must be null for self-draw
    if (hand.discarderId !== null) {
      errors.push({ field: 'discarderId', message: 'self-draw must have null discarderId' });
    }
  }

  if (hand.winType === 'discard') {
    if (hand.discarderId === null || !playerIds.has(hand.discarderId)) {
      errors.push({ field: 'discarderId', message: 'discarderId must be a player in this game' });
    } else if (hand.discarderId === hand.winnerId) {
      errors.push({ field: 'discarderId', message: 'discarderId must differ from winnerId' });
    }
  }

  return errors;
}
