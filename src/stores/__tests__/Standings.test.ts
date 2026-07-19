import { runInAction } from 'mobx';
import { GameStore } from '../GameStore';
import { UndoStore } from '../UndoStore';
import type { Game, Player } from '../../domain/types';

function makePlayers(): [Player, Player, Player, Player] {
  return [
    { id: 'p1', name: 'Alice', wind: 'E' as const },
    { id: 'p2', name: 'Bob', wind: 'S' as const },
    { id: 'p3', name: 'Carol', wind: 'W' as const },
    { id: 'p4', name: 'Dave', wind: 'N' as const },
  ];
}

function makeGame(overrides?: Partial<Game>): Game {
  return {
    id: 'game-1',
    players: makePlayers(),
    rateCents: 10,
    minFaan: 1,
    defaultDiscardMode: 'pays-all',
    hands: [],
    createdAt: 1000,
    schemaVersion: 1,
    ...overrides,
  };
}

describe('Standings / GameStore.balances', () => {
  let gs: GameStore;
  let us: UndoStore;

  beforeEach(() => {
    gs = new GameStore();
    us = new UndoStore();
    runInAction(() => gs.setGame(makeGame()));
  });

  it('empty game — all players 0', () => {
    const bal = gs.balances;
    expect(Object.values(bal).every((v) => v === 0)).toBe(true);
  });

  it('sum of all balances === 0 after empty game', () => {
    const sum = Object.values(gs.balances).reduce((s, v) => s + v, 0);
    expect(sum).toBe(0);
  });

  it('sum === 0 after self-draw', () => {
    runInAction(() =>
      gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      ),
    );
    const sum = Object.values(gs.balances).reduce((s, v) => s + v, 0);
    expect(sum).toBe(0);
  });

  it('sum === 0 after discard hand', () => {
    runInAction(() =>
      gs.addHand(
        { winType: 'discard', winnerId: 'p1', discarderId: 'p2', faan: 3, discardMode: 'pays-all', createdAt: 1 },
        us,
      ),
    );
    const sum = Object.values(gs.balances).reduce((s, v) => s + v, 0);
    expect(sum).toBe(0);
  });

  it('winner balance is positive after self-draw', () => {
    runInAction(() =>
      gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      ),
    );
    expect(gs.balances['p1']).toBeGreaterThan(0);
  });

  it('losers have negative balance after self-draw', () => {
    runInAction(() =>
      gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      ),
    );
    expect(gs.balances['p2']).toBeLessThan(0);
    expect(gs.balances['p3']).toBeLessThan(0);
    expect(gs.balances['p4']).toBeLessThan(0);
  });

  it('balances update after voiding a hand', () => {
    runInAction(() =>
      gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      ),
    );
    const before = gs.balances['p1'];
    runInAction(() => gs.voidHand(gs.game!.hands[0].id, us));
    expect(gs.balances['p1']).toBe(0);
    expect(gs.balances['p1']).toBeLessThan(before);
  });

  it('sum === 0 after void', () => {
    runInAction(() =>
      gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      ),
    );
    runInAction(() => gs.voidHand(gs.game!.hands[0].id, us));
    const sum = Object.values(gs.balances).reduce((s, v) => s + v, 0);
    expect(sum).toBe(0);
  });

  it('balances restore after undo', () => {
    runInAction(() =>
      gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      ),
    );
    const after = gs.balances['p1'];
    runInAction(() => us.undo());
    expect(gs.balances['p1']).toBe(0);
    expect(after).toBeGreaterThan(0);
  });

  it('sum === 0 after multiple hands', () => {
    runInAction(() => {
      gs.addHand({ winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 }, us);
      gs.addHand({ winType: 'discard', winnerId: 'p2', discarderId: 'p3', faan: 4, discardMode: 'pays-all', createdAt: 2 }, us);
      gs.addHand({ winType: 'self-draw', winnerId: 'p3', discarderId: null, faan: 5, discardMode: null, createdAt: 3 }, us);
    });
    const sum = Object.values(gs.balances).reduce((s, v) => s + v, 0);
    expect(sum).toBe(0);
  });

  it('returns empty object when no game set', () => {
    const store = new GameStore();
    expect(store.balances).toEqual({});
  });
});

describe('GameStore.pointBalances', () => {
  let gs: GameStore;
  let us: UndoStore;

  beforeEach(() => {
    gs = new GameStore();
    us = new UndoStore();
    runInAction(() => gs.setGame(makeGame()));
  });

  it('sum of point balances === 0 after self-draw (3 faan = 8 pts each)', () => {
    runInAction(() =>
      gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      ),
    );
    const pts = gs.pointBalances;
    // 3 faan → base=8; each loser pays 8 pts; winner gains 24 pts
    expect(pts['p1']).toBe(24);
    expect(pts['p2']).toBe(-8);
    expect(pts['p3']).toBe(-8);
    expect(pts['p4']).toBe(-8);
    const sum = Object.values(pts).reduce((s, v) => s + v, 0);
    expect(sum).toBe(0);
  });

  it('sum of point balances === 0 after discard pays-all', () => {
    runInAction(() =>
      gs.addHand(
        { winType: 'discard', winnerId: 'p1', discarderId: 'p2', faan: 3, discardMode: 'pays-all', createdAt: 1 },
        us,
      ),
    );
    const pts = gs.pointBalances;
    expect(pts['p1']).toBe(16); // 2*8
    expect(pts['p2']).toBe(-16);
    const sum = Object.values(pts).reduce((s, v) => s + v, 0);
    expect(sum).toBe(0);
  });

  it('returns empty object when no game set', () => {
    const store = new GameStore();
    expect(store.pointBalances).toEqual({});
  });
});
