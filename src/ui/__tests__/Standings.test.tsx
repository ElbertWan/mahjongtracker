import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { GameStore } from '../../stores/GameStore';
import { SessionStore } from '../../stores/SessionStore';
import { UndoStore } from '../../stores/UndoStore';
import * as GameContextModule from '../../stores/GameContext';
import { runInAction } from 'mobx';
import { Standings } from '../Standings';
import type { Game, Player } from '../../domain/types';

// crypto.randomUUID not available in jsdom; provide minimal polyfill
let uuidCounter = 0;
Object.defineProperty(globalThis, 'crypto', {
  value: { randomUUID: () => `uuid-${++uuidCounter}` },
  configurable: true,
});

jest.mock('../../stores/GameContext', () => ({
  useGameStore: jest.fn(),
  useUndoStore: jest.fn(),
  useSessionStore: jest.fn(),
  GameStoreProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

function makePlayers(): [Player, Player, Player, Player] {
  return [
    { id: 'p1', name: 'Alice' },
    { id: 'p2', name: 'Bob' },
    { id: 'p3', name: 'Carol' },
    { id: 'p4', name: 'Dave' },
  ];
}

function makeGame(overrides?: Partial<Game>): Game {
  return {
    id: 'g1',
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

function setupStores(game?: Game | null) {
  const store = new GameStore();
  const undoStore = new UndoStore();
  const sessionStore = new SessionStore();
  if (game) runInAction(() => store.setGame(game));
  (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);
  (GameContextModule.useUndoStore as jest.Mock).mockReturnValue(undoStore);
  (GameContextModule.useSessionStore as jest.Mock).mockReturnValue(sessionStore);
  return { store, undoStore };
}

describe('Standings', () => {
  afterEach(() => jest.clearAllMocks());

  it('shows "No game active" when no game loaded', () => {
    setupStores(null);
    render(<Standings />);
    expect(screen.getByText(/no game active/i)).toBeInTheDocument();
  });

  it('renders all 4 player names', () => {
    setupStores(makeGame());
    render(<Standings />);
    expect(screen.getByText('Alice')).toBeInTheDocument();
    expect(screen.getByText('Bob')).toBeInTheDocument();
    expect(screen.getByText('Carol')).toBeInTheDocument();
    expect(screen.getByText('Dave')).toBeInTheDocument();
  });

  it('shows $0.00 for all players on empty game', () => {
    setupStores(makeGame());
    render(<Standings />);
    const amounts = screen.getAllByText('$0.00');
    expect(amounts).toHaveLength(4);
  });

  it('shows positive balance with + prefix', () => {
    const { store, undoStore } = setupStores(makeGame());
    runInAction(() =>
      store.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        undoStore,
      ),
    );
    render(<Standings />);
    // p1 (Alice) won, should show positive
    const alice = screen.getByText('Alice').closest('[role="listitem"]');
    expect(alice?.textContent).toContain('+');
  });

  it('renders "Record Hand" and "End Game" buttons', () => {
    setupStores(makeGame());
    render(<Standings />);
    expect(screen.getByRole('button', { name: /record hand/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /end game/i })).toBeInTheDocument();
  });

  it('calls onRecordHand when Record Hand clicked', () => {
    setupStores(makeGame());
    const onRecordHand = jest.fn();
    render(<Standings onRecordHand={onRecordHand} />);
    fireEvent.click(screen.getByRole('button', { name: /record hand/i }));
    expect(onRecordHand).toHaveBeenCalled();
  });

  it('calls onEndGame when End Game clicked', () => {
    setupStores(makeGame());
    const onEndGame = jest.fn();
    render(<Standings onEndGame={onEndGame} />);
    fireEvent.click(screen.getByRole('button', { name: /end game/i }));
    expect(onEndGame).toHaveBeenCalled();
  });

  it('sorts players by balance descending (leader first)', () => {
    const { store, undoStore } = setupStores(makeGame());
    // Give p1 a win so they lead
    runInAction(() =>
      store.addHand(
        { winType: 'self-draw', winnerId: 'p1', discarderId: null, faan: 3, discardMode: null, createdAt: 1 },
        undoStore,
      ),
    );
    render(<Standings />);
    const names = screen.getAllByRole('listitem').map((el) => el.textContent ?? '');
    // First item should contain Alice (the winner)
    expect(names[0]).toContain('Alice');
  });
});
