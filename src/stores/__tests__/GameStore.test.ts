/* eslint-disable @typescript-eslint/no-unused-vars */
import { runInAction } from 'mobx';
import { GameStore } from '../GameStore';
import { UndoStore } from '../UndoStore';
import type { Game } from '../../domain/types';

function makeGame(): Game {
  return {
    id: 'g1',
    players: [
      { id: 'p1', name: 'Alice' },
      { id: 'p2', name: 'Bob' },
      { id: 'p3', name: 'Charlie' },
      { id: 'p4', name: 'Diana' },
    ],
    rateCents: 10,
    minFaan: 3,
    defaultDiscardMode: 'pays-all',
    hands: [],
    createdAt: 1_000_000,
    schemaVersion: 1,
  };
}

// ── addHand ──────────────────────────────────────────────────────────────────

describe('GameStore.addHand', () => {
  let gs: GameStore;
  let us: UndoStore;

  beforeEach(() => {
    gs = new GameStore();
    us = new UndoStore();
    runInAction(() => gs.setGame(makeGame()));
  });

  it('throws when no active game', () => {
    const emptyGs = new GameStore();
    expect(() =>
      runInAction(() =>
        emptyGs.addHand(
          { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
          us,
        ),
      ),
    ).toThrow('No active game');
  });

  it('appends hand and balances update', () => {
    runInAction(() =>
      gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      ),
    );
    expect(gs.game!.hands).toHaveLength(1);
    // self-draw 3 faan @ 10 cents/pt: faanToBase(3)=8, 8*10=80 cents each from 3 losers
    expect(gs.balances['p1']).toBe(240);
    expect(gs.balances['p2']).toBe(-80);
  });

  it('assigns monotonically increasing seq', () => {
    runInAction(() => {
      gs.addHand({ winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 }, us);
      gs.addHand({ winType: 'self-draw', winnerId: 'p2', discarderId: null, faan: 3, discardMode: null, createdAt: 2 }, us);
    });
    expect(gs.game!.hands[0].seq).toBe(0);
    expect(gs.game!.hands[1].seq).toBe(1);
  });

  it('rejects invalid hand — log unchanged', () => {
    expect(() =>
      runInAction(() =>
        gs.addHand(
          { winType: 'discard', winnerId: 'p1', discarderId: 'p1', faan: 3, discardMode: null, createdAt: 1 },
          us,
        ),
      ),
    ).toThrow();
    expect(gs.game!.hands).toHaveLength(0);
  });

  it('rejects faan below minFaan by default', () => {
    expect(() =>
      runInAction(() =>
        gs.addHand(
          { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 1, discardMode: null, createdAt: 1 },
          us,
        ),
      ),
    ).toThrow();
  });

  it('allows faan below minFaan with skipMinFaanCheck', () => {
    runInAction(() =>
      gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 1, discardMode: null, createdAt: 1 },
        us,
        { skipMinFaanCheck: true },
      ),
    );
    expect(gs.game!.hands).toHaveLength(1);
  });

  it('adds draw hand with zero balances', () => {
    runInAction(() =>
      gs.addHand(
        { winType: 'draw', winnerId: null, discarderId: null, faan: 0, discardMode: null, createdAt: 1 },
        us,
      ),
    );
    const b = gs.balances;
    expect(Object.values(b).every((v) => v === 0)).toBe(true);
  });

  it('pushes undo command — undo splices hand out', () => {
    runInAction(() =>
      gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      ),
    );
    expect(gs.game!.hands).toHaveLength(1);
    runInAction(() => us.undo());
    expect(gs.game!.hands).toHaveLength(0);
    expect(gs.balances['p1']).toBe(0);
  });

  it('undo then redo restores hand', () => {
    runInAction(() => {
      gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      );
      us.undo();
      us.redo();
    });
    expect(gs.game!.hands).toHaveLength(1);
    expect(gs.balances['p1']).toBe(240);
  });
});

// ── editHand ─────────────────────────────────────────────────────────────────

describe('GameStore.editHand', () => {
  let gs: GameStore;
  let us: UndoStore;

  beforeEach(() => {
    gs = new GameStore();
    us = new UndoStore();
    runInAction(() => gs.setGame(makeGame()));
  });

  it('mutates hand in place — seq and id preserved', () => {
    let handId: string;
    let originalSeq: number;
    runInAction(() => {
      const hand = gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      );
      handId = hand.id;
      originalSeq = hand.seq;
    });

    runInAction(() =>
      gs.editHand(
        handId!,
        { winType: 'self-draw', winnerId: 'p2', discarderId: null, faan: 5, discardMode: null },
        us,
      ),
    );

    expect(gs.game!.hands).toHaveLength(1);
    expect(gs.game!.hands[0].id).toBe(handId!);
    expect(gs.game!.hands[0].seq).toBe(originalSeq!);
    expect(gs.game!.hands[0].winnerId).toBe('p2');
    expect(gs.game!.hands[0].faan).toBe(5);
  });

  it('balances recompute after edit', () => {
    let handId: string;
    runInAction(() => {
      const hand = gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      );
      handId = hand.id;
    });
    expect(gs.balances['p1']).toBeGreaterThan(0);

    runInAction(() =>
      gs.editHand(
        handId!,
        { winType: 'self-draw', winnerId: 'p2', discarderId: null, faan: 3, discardMode: null },
        us,
      ),
    );
    expect(gs.balances['p2']).toBeGreaterThan(0);
    // p1 is now a loser after edit (p2 won the self-draw instead)
    expect(gs.balances['p1']).toBeLessThan(0);
  });

  it('undo restores exact prior hand state', () => {
    let handId: string;
    runInAction(() => {
      const hand = gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      );
      handId = hand.id;
      gs.editHand(
        handId,
        { winType: 'self-draw', winnerId: 'p2', discarderId: null, faan: 5, discardMode: null },
        us,
      );
    });
    expect(gs.game!.hands[0].winnerId).toBe('p2');

    runInAction(() => us.undo());

    expect(gs.game!.hands[0].winnerId).toBe('p1');
    expect(gs.game!.hands[0].faan).toBe(3);
  });

  it('throws when hand not found', () => {
    expect(() =>
      runInAction(() =>
        gs.editHand('nonexistent', { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null }, us),
      ),
    ).toThrow('not found');
  });

  it('throws when editing a voided hand', () => {
    let handId: string;
    runInAction(() => {
      const hand = gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      );
      handId = hand.id;
      gs.voidHand(hand.id, us);
    });
    expect(() =>
      runInAction(() =>
        gs.editHand(handId!, { winType: 'self-draw', winnerId: 'p2', discarderId: null, faan: 3, discardMode: null }, us),
      ),
    ).toThrow('voided');
  });
});

// ── voidHand ──────────────────────────────────────────────────────────────────

describe('GameStore.voidHand', () => {
  let gs: GameStore;
  let us: UndoStore;

  beforeEach(() => {
    gs = new GameStore();
    us = new UndoStore();
    runInAction(() => gs.setGame(makeGame()));
  });

  it('sets voided=true and removes hand from balances', () => {
    let handId: string;
    runInAction(() => {
      const hand = gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      );
      handId = hand.id;
    });
    expect(gs.balances['p1']).toBeGreaterThan(0);

    runInAction(() => gs.voidHand(handId!, us));

    expect(gs.game!.hands[0].voided).toBe(true);
    expect(gs.balances['p1']).toBe(0);
  });

  it('undo restores voided=false', () => {
    let handId: string;
    runInAction(() => {
      const hand = gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      );
      handId = hand.id;
      gs.voidHand(handId, us);
    });
    expect(gs.game!.hands[0].voided).toBe(true);

    runInAction(() => us.undo());

    expect(gs.game!.hands[0].voided).toBe(false);
    expect(gs.balances['p1']).toBeGreaterThan(0);
  });

  it('redo re-voids after undo', () => {
    let handId: string;
    runInAction(() => {
      const hand = gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      );
      handId = hand.id;
      gs.voidHand(handId, us);
      us.undo();
      us.redo();
    });
    expect(gs.game!.hands[0].voided).toBe(true);
  });

  it('throws when hand already voided', () => {
    let handId: string;
    runInAction(() => {
      const hand = gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      );
      handId = hand.id;
      gs.voidHand(handId, us);
    });
    expect(() =>
      runInAction(() => gs.voidHand(handId!, us)),
    ).toThrow('already voided');
  });

  it('throws when hand not found', () => {
    expect(() =>
      runInAction(() => gs.voidHand('nonexistent', us)),
    ).toThrow('not found');
  });
});

// ── undo/redo sequence ────────────────────────────────────────────────────────

describe('undo/redo sequence across add->edit->void', () => {
  it('round-trips log to identical state', () => {
    const gs = new GameStore();
    const us = new UndoStore();
    runInAction(() => gs.setGame(makeGame()));

    let h1Id: string;

    runInAction(() => {
      const h1 = gs.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        us,
      );
      h1Id = h1.id;

      gs.addHand(
        { winType: 'discard', winnerId: 'p2', discarderId: 'p3', faan: 4, discardMode: null, createdAt: 2 },
        us,
      );
    });

    expect(gs.game!.hands).toHaveLength(2);
    const balBefore = { ...gs.balances };

    runInAction(() => us.undo());
    expect(gs.game!.hands).toHaveLength(1);

    runInAction(() => us.undo());
    expect(gs.game!.hands).toHaveLength(0);

    runInAction(() => {
      us.redo();
      us.redo();
    });
    expect(gs.game!.hands).toHaveLength(2);
    expect(gs.balances).toEqual(balBefore);

    // new action clears redo
    runInAction(() => {
      gs.editHand(
        h1Id!,
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 5, discardMode: null },
        us,
      );
    });
    expect(us.canRedo).toBe(false);
  });
});
