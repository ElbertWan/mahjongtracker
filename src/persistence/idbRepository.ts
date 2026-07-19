import { openDB, type IDBPDatabase } from 'idb';
import type { Game } from '../domain/types';
import type { Repository } from './repository';
import { toStored, fromStored } from './serialize';

const DB_NAME = 'mahjong-scoring';
const DB_VERSION = 1;

interface MahjongDB {
  games: {
    key: string;
    value: object;
  };
  meta: {
    key: string;
    value: { key: string; value: string | null };
  };
}

async function openMahjongDB(): Promise<IDBPDatabase<MahjongDB>> {
  return openDB<MahjongDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('games')) {
        db.createObjectStore('games', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    },
  });
}

export class IdbRepository implements Repository {
  private dbPromise: Promise<IDBPDatabase<MahjongDB>> = openMahjongDB();

  async saveGame(game: Game): Promise<void> {
    const db = await this.dbPromise;
    await db.put('games', toStored(game));
  }

  async loadAll(): Promise<Game[]> {
    const db = await this.dbPromise;
    const all = await db.getAll('games');
    const games: Game[] = [];
    for (const raw of all) {
      const game = fromStored(raw);
      if (game !== null) {
        games.push(game);
      }
    }
    return games;
  }

  async deleteGame(id: string): Promise<void> {
    const db = await this.dbPromise;
    await db.delete('games', id);
  }

  async getActiveGameId(): Promise<string | null> {
    const db = await this.dbPromise;
    const record = await db.get('meta', 'activeGameId');
    return record?.value ?? null;
  }

  async setActiveGameId(id: string | null): Promise<void> {
    const db = await this.dbPromise;
    await db.put('meta', { key: 'activeGameId', value: id });
  }
}
