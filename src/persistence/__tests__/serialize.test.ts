import { toStored, fromStored } from '../serialize';
import type { Game, Hand, Player } from '../../domain/types';

function makeGame(overrides?: Partial<Game>): Game {
  const players: [Player, Player, Player, Player] = [
    { id: 'p1', name: 'Alice' },
    { id: 'p2', name: 'Bob' },
    { id: 'p3', name: 'Carol' },
    { id: 'p4', name: 'Dave' },
  ];
  return {
    id: 'game-1',
    players,
    rateCents: 10,
    minFaan: 3,
    defaultDiscardMode: 'pays-all',
    hands: [],
    createdAt: 1000000,
    schemaVersion: 1,
    ...overrides,
  };
}

function makeHand(overrides?: Partial<Hand>): Hand {
  return {
    id: 'hand-1',
    seq: 0,
    winType: 'self-draw',
    winnerId: 'p1',
    discarderId: null,
    faan: 3,
    discardMode: null,
    createdAt: 1000001,
    voided: false,
    ...overrides,
  };
}

describe('serialize', () => {
  describe('toStored / fromStored round-trip', () => {
    it('round-trips a game with no hands', () => {
      const game = makeGame();
      const stored = toStored(game);
      const restored = fromStored(stored);
      expect(restored).toEqual(game);
    });

    it('round-trips a game with hands', () => {
      const game = makeGame({
        hands: [
          makeHand({ id: 'h1', seq: 0, winType: 'self-draw', winnerId: 'p1' }),
          makeHand({ id: 'h2', seq: 1, winType: 'discard', winnerId: 'p2', discarderId: 'p3', discardMode: 'pays-all' }),
        ],
      });
      const stored = toStored(game);
      const restored = fromStored(stored);
      expect(restored).toEqual(game);
    });

    it('round-trips endedAt', () => {
      const game = makeGame({ endedAt: 9999999 });
      expect(fromStored(toStored(game))).toEqual(game);
    });

    it('preserves voided hands', () => {
      const game = makeGame({ hands: [makeHand({ voided: true })] });
      const restored = fromStored(toStored(game));
      expect(restored?.hands[0].voided).toBe(true);
    });

    it('preserves draw hands (null winnerId/discarderId)', () => {
      const game = makeGame({ hands: [makeHand({ winType: 'draw', winnerId: null, discarderId: null, faan: 0 })] });
      const restored = fromStored(toStored(game));
      expect(restored?.hands[0].winType).toBe('draw');
      expect(restored?.hands[0].winnerId).toBeNull();
    });
  });

  describe('fromStored migration', () => {
    it('migrates v0 (no schemaVersion) by adding schemaVersion: 1', () => {
      const v0 = {
        id: 'game-v0',
        players: [
          { id: 'p1', name: 'Alice' },
          { id: 'p2', name: 'Bob' },
          { id: 'p3', name: 'Carol' },
          { id: 'p4', name: 'Dave' },
        ],
        rateCents: 10,
        minFaan: 3,
        defaultDiscardMode: 'pays-all',
        hands: [],
        createdAt: 1000,
        // schemaVersion intentionally absent
      };
      const result = fromStored(v0);
      expect(result).not.toBeNull();
      expect(result?.schemaVersion).toBe(1);
      expect(result?.id).toBe('game-v0');
    });
  });

  describe('fromStored validation — corrupt data rejected gracefully', () => {
    it('returns null for null input', () => {
      expect(fromStored(null)).toBeNull();
    });

    it('returns null for non-object input', () => {
      expect(fromStored('oops')).toBeNull();
      expect(fromStored(42)).toBeNull();
      expect(fromStored([])).toBeNull();
    });

    it('returns null if id is missing', () => {
      const bad = { ...toStored(makeGame()), id: undefined };
      expect(fromStored(bad)).toBeNull();
    });

    it('returns null if rateCents is zero', () => {
      const bad = { ...toStored(makeGame()), rateCents: 0 };
      expect(fromStored(bad)).toBeNull();
    });

    it('returns null if rateCents is negative', () => {
      const bad = { ...toStored(makeGame()), rateCents: -5 };
      expect(fromStored(bad)).toBeNull();
    });

    it('returns null if minFaan is negative', () => {
      const bad = { ...toStored(makeGame()), minFaan: -1 };
      expect(fromStored(bad)).toBeNull();
    });

    it('returns null if defaultDiscardMode is invalid', () => {
      const bad = { ...toStored(makeGame()), defaultDiscardMode: 'unknown' };
      expect(fromStored(bad)).toBeNull();
    });

    it('returns null if players array has wrong length', () => {
      const stored = toStored(makeGame());
      const bad = { ...stored, players: stored.players.slice(0, 3) };
      expect(fromStored(bad)).toBeNull();
    });

    it('returns null if player id is empty string', () => {
      const stored = toStored(makeGame());
      const bad = { ...stored, players: [{ id: '', name: 'Alice' }, ...stored.players.slice(1)] };
      expect(fromStored(bad)).toBeNull();
    });

    it('drops corrupt hand but preserves valid hands', () => {
      const game = makeGame({
        hands: [
          makeHand({ id: 'h-good', seq: 0 }),
          makeHand({ id: 'h-bad', seq: 1, winType: 'HACKED' as unknown as 'self-draw' }),
          makeHand({ id: 'h-good2', seq: 2, winType: 'discard', winnerId: 'p2', discarderId: 'p3' }),
        ],
      });
      const stored = toStored(game);
      const restored = fromStored(stored);
      expect(restored).not.toBeNull();
      expect(restored?.hands).toHaveLength(2);
      expect(restored?.hands.map((h) => h.id)).toEqual(['h-good', 'h-good2']);
    });

    it('drops hand with winnerId pointing to nonexistent player', () => {
      const game = makeGame({
        hands: [makeHand({ winnerId: 'p-ghost' })],
      });
      const stored = toStored(game);
      const restored = fromStored(stored);
      expect(restored?.hands).toHaveLength(0);
    });

    it('does not throw on deeply malformed input', () => {
      expect(() => fromStored({ id: 'x', players: 'not-array' })).not.toThrow();
      expect(fromStored({ id: 'x', players: 'not-array' })).toBeNull();
    });

    it('drops discard hand with null discarderId (zero-sum attack)', () => {
      const game = makeGame({
        hands: [makeHand({ winType: 'discard', winnerId: 'p1', discarderId: null, discardMode: 'pays-all' })],
      });
      const stored = toStored(game);
      // Force discarderId to null to simulate tampered IDB record
      const tamperedHand = { ...stored.hands[0], discarderId: null };
      const tamperedStored = { ...stored, hands: [tamperedHand] };
      const restored = fromStored(tamperedStored);
      // Corrupt hand must be dropped, not silently accepted
      expect(restored?.hands).toHaveLength(0);
    });

    it('drops discard hand where discarderId === winnerId (self-pay attack)', () => {
      const game = makeGame({
        hands: [makeHand({ winType: 'discard', winnerId: 'p1', discarderId: 'p1', discardMode: 'pays-all' })],
      });
      const stored = toStored(game);
      const restored = fromStored(stored);
      expect(restored?.hands).toHaveLength(0);
    });

    it('accepts valid discard hand (discarderId is a different player)', () => {
      const game = makeGame({
        hands: [makeHand({ winType: 'discard', winnerId: 'p1', discarderId: 'p2', discardMode: 'pays-all' })],
      });
      const restored = fromStored(toStored(game));
      expect(restored?.hands).toHaveLength(1);
      expect(restored?.hands[0].discarderId).toBe('p2');
    });

    it('drops non-draw hand with faan below game minFaan', () => {
      const game = makeGame({
        minFaan: 3,
        hands: [makeHand({ winType: 'self-draw', winnerId: 'p1', faan: 1 })],
      });
      const stored = toStored(game);
      // Tamper faan to below minFaan
      const tamperedHand = { ...stored.hands[0], faan: 1 };
      const tamperedStored = { ...stored, hands: [tamperedHand] };
      const restored = fromStored(tamperedStored);
      expect(restored?.hands).toHaveLength(0);
    });

    it('accepts draw hand with faan=0 regardless of minFaan', () => {
      const game = makeGame({
        minFaan: 3,
        hands: [makeHand({ winType: 'draw', winnerId: null, discarderId: null, faan: 0 })],
      });
      const restored = fromStored(toStored(game));
      expect(restored?.hands).toHaveLength(1);
    });
  });
});
