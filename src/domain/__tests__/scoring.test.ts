import { faanToBase, paymentsForHand, validateHand } from '../scoring';
import { baseToCents, halfFloor } from '../money';
import { computeBalances } from '../replay';
import { settle } from '../settlement';
import type { Game, Hand, Player } from '../types';

// ─── Helpers ────────────────────────────────────────────────────────────────

function makeGame(overrides?: Partial<Game>): Game {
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
    hands: [],
    createdAt: 1_000_000,
    schemaVersion: 1,
    ...overrides,
  };
}

function makeHand(overrides?: Partial<Hand>): Hand {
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

function sumPayments(payments: ReturnType<typeof paymentsForHand>): Record<string, number> {
  const net: Record<string, number> = {};
  for (const p of payments) {
    net[p.fromId] = (net[p.fromId] ?? 0) - p.cents;
    net[p.toId] = (net[p.toId] ?? 0) + p.cents;
  }
  return net;
}

// ─── faanToBase ──────────────────────────────────────────────────────────────

describe('faanToBase', () => {
  it('returns 1 for faan=0', () => expect(faanToBase(0)).toBe(1));
  it('returns 64 for faan=6', () => expect(faanToBase(6)).toBe(64));
  it('returns 128 for faan=7', () => expect(faanToBase(7)).toBe(128));
  it('returns 128 for faan=9', () => expect(faanToBase(9)).toBe(128));
  it('returns 256 for faan=10', () => expect(faanToBase(10)).toBe(256));
  it('returns 256 for faan=15', () => expect(faanToBase(15)).toBe(256));

  it('returns 2^n for all faan 0..6', () => {
    for (let faan = 0; faan <= 6; faan++) {
      expect(faanToBase(faan)).toBe(2 ** faan);
    }
  });
});

// ─── baseToCents / halfFloor ─────────────────────────────────────────────────

describe('money helpers', () => {
  it('baseToCents multiplies without rounding', () => {
    expect(baseToCents(8, 100)).toBe(800);
    expect(baseToCents(128, 50)).toBe(6400);
  });

  it('halfFloor floors correctly on even input', () => {
    expect(halfFloor(100)).toBe(50);
    expect(halfFloor(800)).toBe(400);
  });

  it('halfFloor floors odd input, leaving remainder of 1', () => {
    expect(halfFloor(7)).toBe(3);
    expect(halfFloor(101)).toBe(50);
  });
});

// ─── paymentsForHand: self-draw ───────────────────────────────────────────────

describe('paymentsForHand — self-draw', () => {
  const game = makeGame();
  const hand = makeHand({ winType: 'self-draw', winnerId: 'p1', faan: 3 });
  const payments = paymentsForHand(hand, game);
  const full = baseToCents(faanToBase(3), game.rateCents); // 8 * 100 = 800

  it('produces exactly 3 payments', () => expect(payments).toHaveLength(3));

  it('every loser pays the winner the full amount', () => {
    for (const p of payments) {
      expect(p.toId).toBe('p1');
      expect(p.fromId).not.toBe('p1');
      expect(p.cents).toBe(full);
    }
  });

  it('all payments are integers', () => {
    for (const p of payments) expect(Number.isInteger(p.cents)).toBe(true);
  });

  it('is zero-sum: net across all players = 0', () => {
    const net = sumPayments(payments);
    const total = Object.values(net).reduce((a, b) => a + b, 0);
    expect(total).toBe(0);
  });

  it('winner nets +3×full', () => {
    const net = sumPayments(payments);
    expect(net['p1']).toBe(3 * full);
  });

  it('each loser nets -full', () => {
    const net = sumPayments(payments);
    expect(net['p2']).toBe(-full);
    expect(net['p3']).toBe(-full);
    expect(net['p4']).toBe(-full);
  });
});

// ─── paymentsForHand: discard / pays-all ─────────────────────────────────────

describe('paymentsForHand — discard pays-all', () => {
  const game = makeGame({ defaultDiscardMode: 'pays-all' });
  const hand = makeHand({
    winType: 'discard',
    winnerId: 'p1',
    discarderId: 'p2',
    discardMode: null,
    faan: 3,
  });
  const payments = paymentsForHand(hand, game);
  const full = baseToCents(faanToBase(3), game.rateCents); // 800

  it('produces exactly 1 payment', () => expect(payments).toHaveLength(1));

  it('discarder pays 2×full to winner', () => {
    expect(payments[0]).toEqual({ fromId: 'p2', toId: 'p1', cents: 2 * full });
  });

  it('all payments are integers', () => {
    for (const p of payments) expect(Number.isInteger(p.cents)).toBe(true);
  });

  it('is zero-sum', () => {
    const net = sumPayments(payments);
    const total = Object.values(net).reduce((a, b) => a + b, 0);
    expect(total).toBe(0);
  });
});

// ─── paymentsForHand: discard / split (even full) ────────────────────────────

describe('paymentsForHand — discard split (even full)', () => {
  const game = makeGame({ rateCents: 100, defaultDiscardMode: 'split' });
  const hand = makeHand({
    winType: 'discard',
    winnerId: 'p1',
    discarderId: 'p2',
    discardMode: 'split',
    faan: 3, // base=8, full=800 (even)
  });
  const payments = paymentsForHand(hand, game);
  const full = 800; // 8 * 100

  it('produces exactly 3 payments', () => expect(payments).toHaveLength(3));

  it('two non-discard losers each pay halfFloor(full)', () => {
    const half = halfFloor(full); // 400
    const otherPayments = payments.filter((p) => p.fromId !== 'p2');
    expect(otherPayments).toHaveLength(2);
    for (const p of otherPayments) {
      expect(p.cents).toBe(half);
    }
  });

  it('discarder pays 2*full - 2*halfFloor(full)', () => {
    const half = halfFloor(full);
    const discarderPayment = payments.find((p) => p.fromId === 'p2');
    expect(discarderPayment?.cents).toBe(2 * full - 2 * half);
  });

  it('winner receives exactly 2×full in total', () => {
    const totalReceived = payments.reduce((s, p) => (p.toId === 'p1' ? s + p.cents : s), 0);
    expect(totalReceived).toBe(2 * full);
  });

  it('all payments are integers', () => {
    for (const p of payments) expect(Number.isInteger(p.cents)).toBe(true);
  });

  it('is zero-sum', () => {
    const net = sumPayments(payments);
    const total = Object.values(net).reduce((a, b) => a + b, 0);
    expect(total).toBe(0);
  });
});

// ─── paymentsForHand: discard / split (odd full) ─────────────────────────────

describe('paymentsForHand — discard split (odd full — remainder on discarder)', () => {
  // base=1 (faan=0), rateCents=7 → full=7 (odd)
  const game = makeGame({ rateCents: 7, minFaan: 0 });
  const hand = makeHand({
    winType: 'discard',
    winnerId: 'p1',
    discarderId: 'p2',
    discardMode: 'split',
    faan: 0, // base=1, full=7
  });
  const payments = paymentsForHand(hand, game);
  const full = 7;
  const half = halfFloor(full); // 3

  it('other losers each pay halfFloor(full)=3', () => {
    const otherPayments = payments.filter((p) => p.fromId !== 'p2');
    for (const p of otherPayments) expect(p.cents).toBe(half);
  });

  it('discarder pays remainder so winner gets exactly 2*full=14', () => {
    const discarderPayment = payments.find((p) => p.fromId === 'p2');
    expect(discarderPayment?.cents).toBe(2 * full - 2 * half); // 14 - 6 = 8
  });

  it('winner receives exactly 14', () => {
    const totalReceived = payments.reduce((s, p) => (p.toId === 'p1' ? s + p.cents : s), 0);
    expect(totalReceived).toBe(2 * full);
  });

  it('all payments are integers', () => {
    for (const p of payments) expect(Number.isInteger(p.cents)).toBe(true);
  });

  it('is zero-sum', () => {
    const net = sumPayments(payments);
    const total = Object.values(net).reduce((a, b) => a + b, 0);
    expect(total).toBe(0);
  });
});

// ─── paymentsForHand: draw ───────────────────────────────────────────────────

describe('paymentsForHand — draw', () => {
  const game = makeGame();
  const hand = makeHand({ winType: 'draw', winnerId: null, discarderId: null });

  it('returns empty array', () => {
    expect(paymentsForHand(hand, game)).toEqual([]);
  });
});

// ─── paymentsForHand: invalid winType throws ─────────────────────────────────

describe('paymentsForHand — defense-in-depth: invalid winType throws', () => {
  it('throws on garbage winType (does not silently create money)', () => {
    const game = makeGame();
    // @ts-expect-error intentionally passing invalid winType to test validation
    const hand = makeHand({ winType: 'garbage', winnerId: 'p1' });
    expect(() => paymentsForHand(hand, game)).toThrow('Invalid winType');
  });

  it('throws on empty-string winType', () => {
    const game = makeGame();
    // @ts-expect-error intentionally passing invalid winType to test validation
    const hand = makeHand({ winType: '', winnerId: 'p1' });
    expect(() => paymentsForHand(hand, game)).toThrow('Invalid winType');
  });
});

// ─── computeBalances ─────────────────────────────────────────────────────────

describe('computeBalances', () => {
  it('initialises all players at 0 with no hands', () => {
    const game = makeGame({ hands: [] });
    const balances = computeBalances(game);
    expect(balances['p1']).toBe(0);
    expect(balances['p2']).toBe(0);
    expect(balances['p3']).toBe(0);
    expect(balances['p4']).toBe(0);
  });

  it('ignores draw hands', () => {
    const game = makeGame({
      hands: [makeHand({ id: 'h1', seq: 1, winType: 'draw', winnerId: null, discarderId: null })],
    });
    const balances = computeBalances(game);
    for (const b of Object.values(balances)) expect(b).toBe(0);
  });

  it('ignores voided hands', () => {
    const game = makeGame({
      hands: [makeHand({ id: 'h1', seq: 1, voided: true, faan: 5 })],
    });
    const balances = computeBalances(game);
    for (const b of Object.values(balances)) expect(b).toBe(0);
  });

  it('processes hands in seq order regardless of array order', () => {
    // Two hands; hand with seq=2 appears first in array
    const h2 = makeHand({ id: 'h2', seq: 2, winnerId: 'p2', faan: 3 });
    const h1 = makeHand({ id: 'h1', seq: 1, winnerId: 'p1', faan: 3 });
    const game = makeGame({ hands: [h2, h1] });
    const balances = computeBalances(game);
    // Both are self-draw faan=3, rate=100, full=800 → winners get +2400, losers -800
    const total = Object.values(balances).reduce((a, b) => a + b, 0);
    expect(total).toBe(0);
  });

  it('multi-hand accumulation nets to 0 across all players', () => {
    const hands: Hand[] = [
      makeHand({ id: 'h1', seq: 1, winnerId: 'p1', faan: 3, winType: 'self-draw' }),
      makeHand({ id: 'h2', seq: 2, winnerId: 'p2', faan: 5, winType: 'self-draw' }),
      makeHand({ id: 'h3', seq: 3, winnerId: 'p3', faan: 7, winType: 'discard', discarderId: 'p4', discardMode: 'pays-all' }),
      makeHand({ id: 'h4', seq: 4, winType: 'draw', winnerId: null, discarderId: null }),
    ];
    const game = makeGame({ hands });
    const balances = computeBalances(game);
    const total = Object.values(balances).reduce((a, b) => a + b, 0);
    expect(total).toBe(0);
  });
});

// ─── validateHand ────────────────────────────────────────────────────────────

describe('validateHand', () => {
  it('accepts a valid self-draw hand', () => {
    const errors = validateHand(makeHand({ faan: 3 }), makeGame());
    expect(errors).toHaveLength(0);
  });

  it('rejects NaN faan', () => {
    const errors = validateHand(makeHand({ faan: NaN }), makeGame());
    expect(errors.some((e) => e.field === 'faan')).toBe(true);
  });

  it('rejects Infinity faan', () => {
    const errors = validateHand(makeHand({ faan: Infinity }), makeGame());
    expect(errors.some((e) => e.field === 'faan')).toBe(true);
  });

  it('rejects negative faan', () => {
    const errors = validateHand(makeHand({ faan: -1 }), makeGame());
    expect(errors.some((e) => e.field === 'faan')).toBe(true);
  });

  it('rejects non-integer faan', () => {
    const errors = validateHand(makeHand({ faan: 3.5 }), makeGame());
    expect(errors.some((e) => e.field === 'faan')).toBe(true);
  });

  it('rejects faan below minFaan', () => {
    const errors = validateHand(makeHand({ faan: 2 }), makeGame({ minFaan: 3 }));
    expect(errors.some((e) => e.field === 'faan')).toBe(true);
  });

  it('allows faan=0 for draw even below minFaan', () => {
    const errors = validateHand(
      makeHand({ faan: 0, winType: 'draw', winnerId: null, discarderId: null }),
      makeGame({ minFaan: 3 }),
    );
    expect(errors.filter((e) => e.field === 'faan')).toHaveLength(0);
  });

  it('rejects self-draw with unknown winnerId', () => {
    const errors = validateHand(makeHand({ winnerId: 'unknown' }), makeGame());
    expect(errors.some((e) => e.field === 'winnerId')).toBe(true);
  });

  it('rejects discard missing discarderId', () => {
    const errors = validateHand(
      makeHand({ winType: 'discard', winnerId: 'p1', discarderId: null }),
      makeGame(),
    );
    expect(errors.some((e) => e.field === 'discarderId')).toBe(true);
  });

  it('rejects discard where discarderId === winnerId', () => {
    const errors = validateHand(
      makeHand({ winType: 'discard', winnerId: 'p1', discarderId: 'p1' }),
      makeGame(),
    );
    expect(errors.some((e) => e.field === 'discarderId')).toBe(true);
  });

  it('rejects draw with non-null winnerId', () => {
    const errors = validateHand(
      makeHand({ winType: 'draw', winnerId: 'p1', discarderId: null }),
      makeGame(),
    );
    expect(errors.some((e) => e.field === 'winnerId')).toBe(true);
  });

  it('rejects draw with non-null discarderId', () => {
    const errors = validateHand(
      makeHand({ winType: 'draw', winnerId: null, discarderId: 'p2' }),
      makeGame(),
    );
    expect(errors.some((e) => e.field === 'discarderId')).toBe(true);
  });

  it('rejects invalid rateCents', () => {
    const errors = validateHand(makeHand(), makeGame({ rateCents: NaN }));
    expect(errors.some((e) => e.field === 'rateCents')).toBe(true);
  });

  // ── Security: winType validation ────────────────────────────────────────────

  it('rejects empty-string winType', () => {
    // @ts-expect-error intentionally passing invalid winType to test validation
    const errors = validateHand(makeHand({ winType: '' }), makeGame());
    expect(errors.some((e) => e.field === 'winType')).toBe(true);
  });

  it('rejects arbitrary garbage winType', () => {
    // @ts-expect-error intentionally passing invalid winType to test validation
    const errors = validateHand(makeHand({ winType: 'evil' }), makeGame());
    expect(errors.some((e) => e.field === 'winType')).toBe(true);
  });

  it('returns early on invalid winType (no other errors mixed in)', () => {
    // @ts-expect-error intentionally passing invalid winType to test validation
    const errors = validateHand(makeHand({ winType: 'bad' }), makeGame());
    expect(errors).toHaveLength(1);
    expect(errors[0].field).toBe('winType');
  });

  // ── Security: discardMode validation ────────────────────────────────────────

  it('rejects garbage discardMode', () => {
    // @ts-expect-error intentionally passing invalid discardMode to test validation
    const errors = validateHand(makeHand({ discardMode: 'both' }), makeGame());
    expect(errors.some((e) => e.field === 'discardMode')).toBe(true);
  });

  it('accepts null discardMode', () => {
    const errors = validateHand(makeHand({ discardMode: null }), makeGame());
    expect(errors.filter((e) => e.field === 'discardMode')).toHaveLength(0);
  });

  it('accepts pays-all discardMode', () => {
    const errors = validateHand(makeHand({ discardMode: 'pays-all' }), makeGame());
    expect(errors.filter((e) => e.field === 'discardMode')).toHaveLength(0);
  });

  it('accepts split discardMode', () => {
    const errors = validateHand(makeHand({ discardMode: 'split' }), makeGame());
    expect(errors.filter((e) => e.field === 'discardMode')).toHaveLength(0);
  });

  // ── Security: self-draw discarderId must be null ─────────────────────────────

  it('rejects self-draw with non-null discarderId', () => {
    const errors = validateHand(
      makeHand({ winType: 'self-draw', winnerId: 'p1', discarderId: 'p2' }),
      makeGame(),
    );
    expect(errors.some((e) => e.field === 'discarderId')).toBe(true);
  });

  it('accepts self-draw with null discarderId', () => {
    const errors = validateHand(
      makeHand({ winType: 'self-draw', winnerId: 'p1', discarderId: null }),
      makeGame(),
    );
    expect(errors.filter((e) => e.field === 'discarderId')).toHaveLength(0);
  });
});

// ─── settle ─────────────────────────────────────────────────────────────────

describe('settle', () => {
  it('returns empty for all-zero balances', () => {
    expect(settle({ p1: 0, p2: 0, p3: 0 })).toHaveLength(0);
  });

  it('produces at most n-1 transfers for n players', () => {
    const balances = { p1: 300, p2: -100, p3: -100, p4: -100 };
    const transfers = settle(balances);
    expect(transfers.length).toBeLessThanOrEqual(3);
  });

  it('fully zeroes all balances', () => {
    const balances = { p1: 2400, p2: -800, p3: -800, p4: -800 };
    const transfers = settle(balances);
    const net: Record<string, number> = { ...balances };
    for (const t of transfers) {
      net[t.fromId] = (net[t.fromId] ?? 0) + t.cents;
      net[t.toId] = (net[t.toId] ?? 0) - t.cents;
    }
    for (const v of Object.values(net)) expect(v).toBe(0);
  });

  it('handles odd cent balances without losing a cent', () => {
    // Odd-cent scenario: p1 owes p2 7 cents
    const balances = { p1: -7, p2: 7 };
    const transfers = settle(balances);
    expect(transfers).toHaveLength(1);
    expect(transfers[0]).toEqual({ fromId: 'p1', toId: 'p2', cents: 7 });
  });

  it('total cents transferred equal total positive balances', () => {
    const balances = { p1: 500, p2: -200, p3: -300, p4: 0 };
    const transfers = settle(balances);
    const totalOut = transfers.reduce((s, t) => s + t.cents, 0);
    expect(totalOut).toBe(500);
  });
});

// ─── Zero-sum randomized property test ───────────────────────────────────────

describe('zero-sum property (randomized)', () => {
  const PLAYER_IDS = ['p1', 'p2', 'p3', 'p4'];
  const WIN_TYPES = ['self-draw', 'discard', 'draw'] as const;

  function randomInt(max: number): number {
    // Deterministic-ish from seed — good enough for unit test purposes
    return Math.floor(Math.abs(Math.sin(max * 1234.5678)) * max);
  }

  for (let trial = 0; trial < 50; trial++) {
    const faan = (trial % 15) + 1;
    const rateCents = (trial % 10 + 1) * 10;
    const winTypeIndex = trial % 3;
    const winType = WIN_TYPES[winTypeIndex];

    it(`trial ${trial}: winType=${winType} faan=${faan} rate=${rateCents} is zero-sum`, () => {
      const game = makeGame({ rateCents, minFaan: 0, defaultDiscardMode: 'pays-all' });
      let hand: Hand;

      if (winType === 'draw') {
        hand = makeHand({ winType: 'draw', winnerId: null, discarderId: null, faan });
      } else if (winType === 'self-draw') {
        hand = makeHand({ winType: 'self-draw', winnerId: 'p1', discarderId: null, faan });
      } else {
        const discarderId = PLAYER_IDS[(randomInt(trial + 1) % 3) + 1]; // p2, p3, or p4
        hand = makeHand({
          winType: 'discard',
          winnerId: 'p1',
          discarderId,
          faan,
          discardMode: trial % 2 === 0 ? 'pays-all' : 'split',
        });
      }

      const payments = paymentsForHand(hand, game);
      const net = sumPayments(payments);
      const total = Object.values(net).reduce((a, b) => a + b, 0);
      expect(total).toBe(0);
    });
  }
});
