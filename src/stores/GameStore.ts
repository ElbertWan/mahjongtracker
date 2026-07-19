import { makeObservable, observable, action } from 'mobx';
import type { Game, Hand } from '../domain/types';
import { computeBalances } from '../domain/replay';

/**
 * GameStore — MobX store for active game state and mutations.
 *
 * Invariants:
 * - game.hands is mutated in place; replay computes balances from it
 * - All hand mutations (edit, void) preserve seq ordering
 * - Undo stack is bounded; old snapshots are dropped
 */
export class GameStore {
  game: Game | null = null;
  undoStack: Game[] = [];
  readonly MAX_UNDO_DEPTH = 10;

  constructor() {
    makeObservable(this, {
      game: observable,
      undoStack: observable,
      editHand: action,
      voidHand: action,
      undo: action,
      setGame: action,
    });
  }

  setGame(game: Game) {
    this.game = game;
    this.undoStack = [];
  }

  /**
   * Edit a hand in place; pushes prior state to undo stack.
   * Returns true if edit succeeded, false if hand not found.
   */
  editHand(handId: string, updates: Partial<Hand>): boolean {
    if (!this.game) return false;

    const index = this.game.hands.findIndex((h) => h.id === handId);
    if (index === -1) return false;

    // Save current game state before mutation
    this.undoStack.push(this.deepCopyGame(this.game));
    if (this.undoStack.length > this.MAX_UNDO_DEPTH) {
      this.undoStack.shift();
    }

    // Update hand in place
    Object.assign(this.game.hands[index], updates);
    return true;
  }

  /**
   * Void a hand (set voided=true); pushes prior state to undo stack.
   * Returns true if hand found and voided, false otherwise.
   */
  voidHand(handId: string): boolean {
    if (!this.game) return false;

    const hand = this.game.hands.find((h) => h.id === handId);
    if (!hand) return false;

    // Save current game state before mutation
    this.undoStack.push(this.deepCopyGame(this.game));
    if (this.undoStack.length > this.MAX_UNDO_DEPTH) {
      this.undoStack.shift();
    }

    hand.voided = true;
    return true;
  }

  /**
   * Check if undo is available.
   */
  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  /**
   * Undo last action; restores prior game state.
   * Returns true if undo succeeded, false if no undo available.
   */
  undo(): boolean {
    if (this.undoStack.length === 0 || !this.game) return false;

    const priorGame = this.undoStack.pop();
    if (priorGame) {
      this.game = priorGame;
      return true;
    }
    return false;
  }

  /**
   * Read selector: get balances for current game (replayed from hands).
   * Returns empty object if no game.
   */
  get balances(): Record<string, number> {
    if (!this.game) return {};
    return computeBalances(this.game);
  }

  /**
   * Deep copy a game object for undo snapshots.
   */
  deepCopyGame(game: Game): Game {
    return {
      ...game,
      players: [...game.players],
      hands: game.hands.map((h) => ({ ...h })),
    };
  }
}

