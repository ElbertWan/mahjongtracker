import { InMemoryRepository } from '../repository';
import type { Game, Player } from '../../domain/types';

function makeGame(id = 'game-1'): Game {
  const players: [Player, Player, Player, Player] = [
    { id: 'p1', name: 'Alice' },
    { id: 'p2', name: 'Bob' },
    { id: 'p3', name: 'Carol' },
    { id: 'p4', name: 'Dave' },
  ];
  return {
    id,
    players,
    rateCents: 10,
    minFaan: 3,
    defaultDiscardMode: 'pays-all',
    hands: [],
    createdAt: 1000000,
    schemaVersion: 1,
  };
}

describe('InMemoryRepository', () => {
  let repo: InMemoryRepository;

  beforeEach(() => {
    repo = new InMemoryRepository();
  });

  describe('saveGame / loadAll', () => {
    it('loads empty list initially', async () => {
      expect(await repo.loadAll()).toEqual([]);
    });

    it('saves and loads a game', async () => {
      const game = makeGame();
      await repo.saveGame(game);
      const loaded = await repo.loadAll();
      expect(loaded).toHaveLength(1);
      expect(loaded[0]).toEqual(game);
    });

    it('loaded game is a deep clone (not same reference)', async () => {
      const game = makeGame();
      await repo.saveGame(game);
      const loaded = await repo.loadAll();
      expect(loaded[0]).not.toBe(game);
    });

    it('upserts on second save', async () => {
      const game = makeGame();
      await repo.saveGame(game);
      const updated = { ...game, rateCents: 50 };
      await repo.saveGame(updated);
      const loaded = await repo.loadAll();
      expect(loaded).toHaveLength(1);
      expect(loaded[0].rateCents).toBe(50);
    });

    it('stores multiple games', async () => {
      await repo.saveGame(makeGame('game-1'));
      await repo.saveGame(makeGame('game-2'));
      const loaded = await repo.loadAll();
      expect(loaded).toHaveLength(2);
    });
  });

  describe('deleteGame', () => {
    it('removes a stored game', async () => {
      await repo.saveGame(makeGame());
      await repo.deleteGame('game-1');
      expect(await repo.loadAll()).toEqual([]);
    });

    it('does not throw when deleting nonexistent id', async () => {
      await expect(repo.deleteGame('nope')).resolves.toBeUndefined();
    });
  });

  describe('activeGameId', () => {
    it('returns null initially', async () => {
      expect(await repo.getActiveGameId()).toBeNull();
    });

    it('persists and returns the active game id', async () => {
      await repo.setActiveGameId('game-1');
      expect(await repo.getActiveGameId()).toBe('game-1');
    });

    it('can be cleared to null', async () => {
      await repo.setActiveGameId('game-1');
      await repo.setActiveGameId(null);
      expect(await repo.getActiveGameId()).toBeNull();
    });
  });
});
