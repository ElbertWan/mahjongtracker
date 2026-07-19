import type { Game } from '../domain/types';

export interface Repository {
  saveGame(game: Game): Promise<void>;
  loadAll(): Promise<Game[]>;
  deleteGame(id: string): Promise<void>;
  getActiveGameId(): Promise<string | null>;
  setActiveGameId(id: string | null): Promise<void>;
}

export class InMemoryRepository implements Repository {
  private games: Map<string, Game> = new Map();
  private activeGameId: string | null = null;

  async saveGame(game: Game): Promise<void> {
    this.games.set(game.id, structuredClone(game));
  }

  async loadAll(): Promise<Game[]> {
    return Array.from(this.games.values()).map((g) => structuredClone(g));
  }

  async deleteGame(id: string): Promise<void> {
    this.games.delete(id);
  }

  async getActiveGameId(): Promise<string | null> {
    return this.activeGameId;
  }

  async setActiveGameId(id: string | null): Promise<void> {
    this.activeGameId = id;
  }
}
