import { runInAction } from 'mobx';
import { SessionStore } from '../SessionStore';
import { InMemoryRepository } from '../../persistence/repository';
import type { Game, Player } from '../../domain/types';

function makeGame(id = 'g1'): Game {
  const players: [Player, Player, Player, Player] = [
    { id: 'p1', name: 'Alice' },
    { id: 'p2', name: 'Bob' },
    { id: 'p3', name: 'Carol' },
    { id: 'p4', name: 'Dave' },
  ];
  return { id, players, rateCents: 10, minFaan: 3, defaultDiscardMode: 'pays-all', hands: [], createdAt: 1000, schemaVersion: 1 };
}

describe('SessionStore', () => {
  let ss: SessionStore;
  beforeEach(() => { ss = new SessionStore(); });

  it('starts empty', () => {
    expect(ss.gameList).toEqual([]);
    expect(ss.activeGameId).toBeNull();
  });

  it('addGame stores game', () => {
    runInAction(() => ss.addGame(makeGame()));
    expect(ss.gameList).toHaveLength(1);
  });

  it('setActiveGame sets and getActiveGame returns it', () => {
    runInAction(() => {
      ss.addGame(makeGame());
      ss.setActiveGame('g1');
    });
    expect(ss.getActiveGame()?.id).toBe('g1');
  });

  it('setActiveGame throws for unknown id', () => {
    expect(() => runInAction(() => ss.setActiveGame('nope'))).toThrow();
  });

  it('removeGame clears active if active removed', () => {
    runInAction(() => {
      ss.addGame(makeGame());
      ss.setActiveGame('g1');
      ss.removeGame('g1');
    });
    expect(ss.activeGameId).toBeNull();
  });

  it('gameList sorted newest first', () => {
    runInAction(() => {
      ss.addGame(makeGame('old'));
      ss.addGame({ ...makeGame('new'), createdAt: 9999999 });
    });
    expect(ss.gameList[0].id).toBe('new');
  });

  it('loadFromRepo hydrates games and activeGameId', async () => {
    const repo = new InMemoryRepository();
    const game = makeGame();
    await repo.saveGame(game);
    await repo.setActiveGameId('g1');
    await ss.loadFromRepo(repo);
    expect(ss.gameList).toHaveLength(1);
    expect(ss.activeGameId).toBe('g1');
  });

  it('loadFromRepo ignores activeGameId if game not in store', async () => {
    const repo = new InMemoryRepository();
    await repo.setActiveGameId('ghost-id');
    await ss.loadFromRepo(repo);
    expect(ss.activeGameId).toBeNull();
  });
});
