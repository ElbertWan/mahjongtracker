import { makeAutoObservable, runInAction } from 'mobx';
import type { Game, PlayerId, Transfer } from '../domain/types';
import type { Repository } from '../persistence/repository';
import { computeBalances } from '../domain/replay';
import { settle } from '../domain/settlement';

export class SessionStore {
  games: Map<string, Game> = new Map();
  activeGameId: string | null = null;
  isLoading = false;

  constructor() {
    makeAutoObservable(this);
  }

  addGame(game: Game): void {
    this.games.set(game.id, game);
  }

  updateGame(game: Game): void {
    if (!this.games.has(game.id)) {
      throw new Error(`Game ${game.id} not found`);
    }
    this.games.set(game.id, game);
  }

  removeGame(id: string): void {
    this.games.delete(id);
    if (this.activeGameId === id) {
      this.activeGameId = null;
    }
  }

  setActiveGame(id: string | null): void {
    if (id !== null && !this.games.has(id)) {
      throw new Error(`Game ${id} not found`);
    }
    this.activeGameId = id;
  }

  getActiveGame(): Game | null {
    if (!this.activeGameId) return null;
    return this.games.get(this.activeGameId) ?? null;
  }

  get gameList(): Game[] {
    return Array.from(this.games.values()).sort((a, b) => b.createdAt - a.createdAt);
  }

  get activeGameBalances(): Record<PlayerId, number> {
    const game = this.getActiveGame();
    if (!game) return {};
    return computeBalances(game);
  }

  get activeGameSettlement(): Transfer[] {
    return settle(this.activeGameBalances);
  }

  async loadFromRepo(repo: Repository): Promise<void> {
    runInAction(() => { this.isLoading = true; });
    try {
      const [games, activeId] = await Promise.all([
        repo.loadAll(),
        repo.getActiveGameId(),
      ]);
      runInAction(() => {
        this.games.clear();
        for (const game of games) {
          this.games.set(game.id, game);
        }
        this.activeGameId = (activeId && this.games.has(activeId)) ? activeId : null;
      });
    } finally {
      runInAction(() => { this.isLoading = false; });
    }
  }
}
