import { makeAutoObservable } from 'mobx';
import type { DiscardMode, Game, Hand, PlayerId, WinType } from '../domain/types';
import { validateHand } from '../domain/scoring';
import { computeBalances, computePointBalances } from '../domain/replay';
import type { UndoStore } from './UndoStore';

export interface AddHandParams {
  winType: WinType;
  winnerId: PlayerId | null;
  discarderId: PlayerId | null;
  faan: number;
  discardMode: DiscardMode | null;
  createdAt: number;
}

export interface EditHandParams {
  winType: WinType;
  winnerId: PlayerId | null;
  discarderId: PlayerId | null;
  faan: number;
  discardMode: DiscardMode | null;
}

export interface HandMutationOptions {
  skipMinFaanCheck?: boolean;
}

export class GameStore {
  game: Game | null = null;

  constructor() {
    makeAutoObservable(this);
  }

  setGame(game: Game): void {
    this.game = game;
  }

  get balances(): Record<PlayerId, number> {
    if (!this.game) return {};
    return computeBalances(this.game);
  }

  get pointBalances(): Record<PlayerId, number> {
    if (!this.game) return {};
    return computePointBalances(this.game);
  }

  addHand(
    params: AddHandParams,
    undoStore: UndoStore,
    options: HandMutationOptions = {},
  ): Hand {
    if (!this.game) throw new Error('No active game');

    const maxSeq = this.game.hands.reduce((m, h) => Math.max(m, h.seq), -1);
    const hand: Hand = {
      id: crypto.randomUUID(),
      seq: maxSeq + 1,
      winType: params.winType,
      winnerId: params.winnerId,
      discarderId: params.discarderId,
      faan: params.faan,
      discardMode: params.discardMode,
      createdAt: params.createdAt,
      voided: false,
    };

    const allErrors = validateHand(hand, this.game);
    const errors = options.skipMinFaanCheck
      ? allErrors.filter(
          (e) => !(e.field === 'faan' && e.message.startsWith('faan must be >=')),
        )
      : allErrors;

    if (errors.length > 0) {
      throw new Error(errors.map((e) => e.message).join('; '));
    }

    const game = this.game;
    game.hands.push(hand);

    undoStore.push({
      label: `Add ${hand.winType} (${hand.faan} faan)`,
      undo: () => {
        const idx = game.hands.findIndex((h) => h.id === hand.id);
        if (idx !== -1) game.hands.splice(idx, 1);
      },
      redo: () => {
        game.hands.push(hand);
      },
    });

    return hand;
  }

  editHand(
    handId: string,
    params: EditHandParams,
    undoStore: UndoStore,
    options: HandMutationOptions = {},
  ): void {
    if (!this.game) throw new Error('No active game');

    const hand = this.game.hands.find((h) => h.id === handId);
    if (!hand) throw new Error(`Hand ${handId} not found`);
    if (hand.voided) throw new Error('Cannot edit a voided hand');

    const snapshot: EditHandParams = {
      winType: hand.winType,
      winnerId: hand.winnerId,
      discarderId: hand.discarderId,
      faan: hand.faan,
      discardMode: hand.discardMode,
    };

    const candidateHand: Hand = { ...hand, ...params };
    const allErrors = validateHand(candidateHand, this.game);
    const errors = options.skipMinFaanCheck
      ? allErrors.filter(
          (e) => !(e.field === 'faan' && e.message.startsWith('faan must be >=')),
        )
      : allErrors;

    if (errors.length > 0) throw new Error(errors.map((e) => e.message).join('; '));

    hand.winType = params.winType;
    hand.winnerId = params.winnerId;
    hand.discarderId = params.discarderId;
    hand.faan = params.faan;
    hand.discardMode = params.discardMode;

    undoStore.push({
      label: 'Edit hand',
      undo: () => {
        hand.winType = snapshot.winType;
        hand.winnerId = snapshot.winnerId;
        hand.discarderId = snapshot.discarderId;
        hand.faan = snapshot.faan;
        hand.discardMode = snapshot.discardMode;
      },
      redo: () => {
        hand.winType = params.winType;
        hand.winnerId = params.winnerId;
        hand.discarderId = params.discarderId;
        hand.faan = params.faan;
        hand.discardMode = params.discardMode;
      },
    });
  }

  voidHand(handId: string, undoStore: UndoStore): void {
    if (!this.game) throw new Error('No active game');

    const hand = this.game.hands.find((h) => h.id === handId);
    if (!hand) throw new Error(`Hand ${handId} not found`);
    if (hand.voided) throw new Error('Hand is already voided');

    hand.voided = true;

    undoStore.push({
      label: 'Void hand',
      undo: () => { hand.voided = false; },
      redo: () => { hand.voided = true; },
    });
  }
}
