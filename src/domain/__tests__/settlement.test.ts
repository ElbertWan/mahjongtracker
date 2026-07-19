import { settle } from '../settlement';
import { computeBalances } from '../replay';
import type { Game, Hand, Player, Transfer } from '../types';
import { formatCents } from '../../ui/format';

// ─── Helpers ────────────────────────────────────────────────────────────────

function makeGame(hands: Hand[] = []): Game {
  const players: [Player, Player, Player, Player] = [
    { id: 'p1', name: 'Alice' },
    { id: 'p2', name: 'Bob' },
    { id: 'p3', name: 'Carol' },
    { id: 'p4', name: 'Dave' },
  ];
  return {
    id: 'g1',
    players,
    rateCents: 100,
    minFaan: 3,
    defaultDiscardMode: 'pays-all',
    hands,
    createdAt: 1_000_000,
    schemaVersion: 1,
  };
}

function makeHand(overrides: Partial<Hand> = {}): Hand {
  return {
    id: 'h1',
    seq: 1,
    winType: 'self-draw',
    winnerId: 'p1',
    discarderId: null,
    faan: 3,
    discardMode: null,
    createdAt: 1_000_001,
    voided: false,
    ...overrides,
  };
}

/** Apply transfers back to balances and verify all are zeroed. */
function applyTransfers(
  balances: Record<string, number>,
  transfers: Transfer[],
): Record<string, number> {
  const result = { ...balances };
  for (const t of transfers) {
    result[t.fromId] = (result[t.fromId] ?? 0) + t.cents;
    result[t.toId] = (result[t.toId] ?? 0) - t.cents;
  }
  return result;
}

// ─── settle: basic invariants ───────────────────────────────────────────────

describe('settle — basic invariants', () => {
  it('returns [] for all-zero balances', () => {
    expect(settle({ p1: 0, p2: 0, p3: 0, p4: 0 })).toEqual([]);
  });

  it('returns [] for empty input', () => {
    expect(settle({})).toEqual([]);
  });

  it('fully zeroes a simple 2-player debt', () => {
    const balances = { p1: -500, p2: 500 };
    const transfers = settle(balances);
    const after = applyTransfers(balances, transfers);
    for (const v of Object.values(after)) expect(v).toBe(0);
  });

  it('all amounts are positive integers', () => {
    const balances = { p1: 2400, p2: -800, p3: -800, p4: -800 };
    const transfers = settle(balances);
    for (const t of transfers) {
      expect(t.cents).toBeGreaterThan(0);
      expect(Number.isInteger(t.cents)).toBe(true);
    }
  });
});

// ─── settle: single big winner (4-player) ────────────────────────────────────

describe('settle — single big winner', () => {
  const balances = { p1: 2400, p2: -800, p3: -800, p4: -800 };
  const transfers = settle(balances);

  it('produces at most 3 transfers (n−1)', () => {
    expect(transfers.length).toBeLessThanOrEqual(3);
  });

  it('fully zeroes all balances', () => {
    const after = applyTransfers(balances, transfers);
    for (const v of Object.values(after)) expect(v).toBe(0);
  });

  it('all transfers go to p1 (the winner)', () => {
    for (const t of transfers) expect(t.toId).toBe('p1');
  });

  it('each debtor pays exactly their balance', () => {
    const paid: Record<string, number> = {};
    for (const t of transfers) {
      paid[t.fromId] = (paid[t.fromId] ?? 0) + t.cents;
    }
    expect(paid['p2']).toBe(800);
    expect(paid['p3']).toBe(800);
    expect(paid['p4']).toBe(800);
  });
});

// ─── settle: 4-way symmetric ─────────────────────────────────────────────────

describe('settle — 4-way symmetric (two win, two lose)', () => {
  const balances = { p1: 300, p2: 200, p3: -100, p4: -400 };
  const transfers = settle(balances);

  it('produces at most n−1 transfers', () => {
    expect(transfers.length).toBeLessThanOrEqual(3);
  });

  it('fully zeroes all balances', () => {
    const after = applyTransfers(balances, transfers);
    for (const v of Object.values(after)) expect(v).toBe(0);
  });

  it('total cents transferred equals sum of positive balances', () => {
    const totalPositive = Object.values(balances)
      .filter((v) => v > 0)
      .reduce((a, b) => a + b, 0);
    const totalTransferred = transfers.reduce((s, t) => s + t.cents, 0);
    expect(totalTransferred).toBe(totalPositive);
  });
});

// ─── settle: odd-cent balances ───────────────────────────────────────────────

describe('settle — odd-cent balances', () => {
  it('handles a single odd-cent transfer', () => {
    const balances = { p1: -7, p2: 7 };
    const transfers = settle(balances);
    expect(transfers).toHaveLength(1);
    expect(transfers[0]).toEqual({ fromId: 'p1', toId: 'p2', cents: 7 });
  });

  it('fully zeroes odd-cent multi-player scenario', () => {
    // Arising naturally from a split hand: discarder pays odd remainder
    const balances = { p1: 14, p2: -8, p3: -3, p4: -3 };
    const transfers = settle(balances);
    const after = applyTransfers(balances, transfers);
    for (const v of Object.values(after)) expect(v).toBe(0);
  });

  it('transfer count ≤ n−1 for odd-cent multi-player', () => {
    const balances = { p1: 14, p2: -8, p3: -3, p4: -3 };
    const transfers = settle(balances);
    expect(transfers.length).toBeLessThanOrEqual(3);
  });
});

// ─── settle: integration with computeBalances ────────────────────────────────

describe('settle — integration: applying transfers zeroes standings', () => {
  it('fully settles a realistic multi-hand game', () => {
    const hands: Hand[] = [
      makeHand({ id: 'h1', seq: 1, winnerId: 'p1', faan: 3, winType: 'self-draw' }),
      makeHand({ id: 'h2', seq: 2, winnerId: 'p2', faan: 5, winType: 'self-draw' }),
      makeHand({
        id: 'h3',
        seq: 3,
        winnerId: 'p3',
        faan: 7,
        winType: 'discard',
        discarderId: 'p4',
        discardMode: 'pays-all',
      }),
    ];
    const game = makeGame(hands);
    const balances = computeBalances(game);

    // Pre-condition: balances sum to 0
    const sum = Object.values(balances).reduce((a, b) => a + b, 0);
    expect(sum).toBe(0);

    const transfers = settle(balances);
    expect(transfers.length).toBeLessThanOrEqual(3); // at most n−1 = 3

    const after = applyTransfers(balances, transfers);
    for (const v of Object.values(after)) expect(v).toBe(0);
  });

  it('handles a game where all players break even (all draws)', () => {
    const hands: Hand[] = [
      makeHand({ id: 'h1', seq: 1, winType: 'draw', winnerId: null, discarderId: null }),
      makeHand({ id: 'h2', seq: 2, winType: 'draw', winnerId: null, discarderId: null }),
    ];
    const game = makeGame(hands);
    const balances = computeBalances(game);
    const transfers = settle(balances);
    expect(transfers).toHaveLength(0);
  });
});

// ─── formatCents ─────────────────────────────────────────────────────────────

describe('formatCents', () => {
  it('formats positive whole dollars', () => {
    expect(formatCents(1000)).toBe('$10.00');
  });

  it('formats cents only', () => {
    expect(formatCents(5)).toBe('$0.05');
    expect(formatCents(50)).toBe('$0.50');
  });

  it('formats mixed dollars and cents', () => {
    expect(formatCents(1050)).toBe('$10.50');
    expect(formatCents(123)).toBe('$1.23');
  });

  it('formats zero', () => {
    expect(formatCents(0)).toBe('$0.00');
  });

  it('formats negative amounts', () => {
    expect(formatCents(-50)).toBe('-$0.50');
    expect(formatCents(-1000)).toBe('-$10.00');
  });

  it('pads single-digit cents with leading zero', () => {
    expect(formatCents(101)).toBe('$1.01');
    expect(formatCents(9)).toBe('$0.09');
  });
});

// ─── Property test: random zero-sum inputs always fully settle ────────────────

describe('settle — property: random zero-sum inputs', () => {
  function randomZeroSumBalances(n: number, seed: number): Record<string, number> {
    const ids = Array.from({ length: n }, (_, i) => `p${i + 1}`);
    const balances: Record<string, number> = {};
    let sum = 0;
    for (let i = 0; i < n - 1; i++) {
      // Deterministic pseudo-random: avoid actual Math.random for reproducibility
      const val = ((seed * (i + 1) * 31337) % 2001) - 1000;
      balances[ids[i] as string] = val;
      sum += val;
    }
    balances[ids[n - 1] as string] = -sum;
    return balances;
  }

  for (let trial = 0; trial < 30; trial++) {
    const n = (trial % 4) + 2; // 2..5 players
    const seed = trial * 7919 + 1;
    it(`trial ${trial}: n=${n} always fully settles`, () => {
      const balances = randomZeroSumBalances(n, seed);
      const total = Object.values(balances).reduce((a, b) => a + b, 0);
      expect(total).toBe(0); // precondition

      const transfers = settle(balances);

      // At most n−1 transfers
      const nonZeroPlayers = Object.values(balances).filter((v) => v !== 0).length;
      expect(transfers.length).toBeLessThanOrEqual(Math.max(nonZeroPlayers - 1, 0));

      // Fully zeroes
      const after = applyTransfers(balances, transfers);
      for (const v of Object.values(after)) expect(v).toBe(0);
    });
  }
});
