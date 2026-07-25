import { reaction, toJS } from 'mobx';
import { GameStore } from './GameStore';
import { UndoStore } from './UndoStore';
import { SessionStore } from './SessionStore';
import type { Repository } from '../persistence/repository';
import type { Game } from '../domain/types';

const AUTOSAVE_DELAY_MS = 300;

export class RootStore {
  readonly gameStore: GameStore;
  readonly undoStore: UndoStore;
  readonly sessionStore: SessionStore;
  readonly repo: Repository;

  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(repo: Repository) {
    this.repo = repo;
    this.gameStore = new GameStore();
    this.undoStore = new UndoStore();
    this.sessionStore = new SessionStore();

    // Debounced autosave: whenever game hands change, schedule a write
    reaction(
      () => {
        const game = this.gameStore.game;
        if (!game) return null;
        return game.hands.map((h) => `${h.id}:${h.voided}:${h.faan}:${h.winType}`).join(',');
      },
      () => {
        const game = this.gameStore.game;
        if (!game) return;
        this.scheduleSave(game.id);
      },
    );
  }

  private scheduleSave(gameId: string): void {
    if (this.saveTimer !== null) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      const game = this.gameStore.game;
      if (!game || game.id !== gameId) return;
      // toJS strips MobX observability so IDB can clone it
      void this.repo.saveGame(toJS(game) as Game);
    }, AUTOSAVE_DELAY_MS);
  }

  async boot(): Promise<void> {
    await this.sessionStore.loadFromRepo(this.repo);
    const activeGame = this.sessionStore.getActiveGame();
    if (activeGame) {
      this.gameStore.setGame(activeGame);
    }
  }

  async startGame(game: Game): Promise<void> {
    this.sessionStore.addGame(game);
    this.sessionStore.setActiveGame(game.id);
    this.gameStore.setGame(game);
    this.undoStore.clear();
    await this.repo.saveGame(game);
    await this.repo.setActiveGameId(game.id);
  }

  async setActiveGame(gameId: string | null): Promise<void> {
    this.sessionStore.setActiveGame(gameId);
    const game = this.sessionStore.getActiveGame();
    if (game) {
      this.gameStore.setGame(game);
      this.undoStore.clear();
    }
    await this.repo.setActiveGameId(gameId);
  }

  async endActiveGame(endedAt: number): Promise<void> {
    const game = this.gameStore.game;
    if (!game) return;
    const ended = this.gameStore.endGame(game, endedAt);
    this.gameStore.setGame(ended);
    this.sessionStore.updateGame(ended);
    await this.repo.saveGame(ended);
  }

  async deleteGame(gameId: string): Promise<void> {
    const wasActive = this.gameStore.game?.id === gameId;
    this.sessionStore.removeGame(gameId);
    if (wasActive) {
      const next = this.sessionStore.gameList[0] ?? null;
      if (next) {
        this.gameStore.setGame(next);
        this.sessionStore.setActiveGame(next.id);
        await this.repo.setActiveGameId(next.id);
      } else {
        this.gameStore.setGame(null as unknown as Game);
        await this.repo.setActiveGameId(null);
      }
    }
    await this.repo.deleteGame(gameId);
  }
}
