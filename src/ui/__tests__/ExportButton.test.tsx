import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { GameStore } from '../../stores/GameStore';
import { SessionStore } from '../../stores/SessionStore';
import { UndoStore } from '../../stores/UndoStore';
import * as GameContextModule from '../../stores/GameContext';
import { runInAction } from 'mobx';
import { ExportButton } from '../ExportButton';
import type { Game, Player } from '../../domain/types';

// crypto.randomUUID not available in jsdom; provide minimal polyfill
let uuidCounter = 0;
Object.defineProperty(globalThis, 'crypto', {
  value: { randomUUID: () => `uuid-${++uuidCounter}` },
  configurable: true,
});

jest.mock('../../stores/GameContext', () => ({
  useGameStore: jest.fn(),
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
    createdAt: 1658102400000, // 2022-07-18 00:00:00 UTC for consistent date
    schemaVersion: 1,
    ...overrides,
  };
}

function setupStores(game?: Game | null) {
  const gameStore = new GameStore();
  const sessionStore = new SessionStore();
  const undoStore = new UndoStore();
  if (game) runInAction(() => gameStore.setGame(game));
  (GameContextModule.useGameStore as jest.Mock).mockReturnValue(gameStore);
  (GameContextModule.useSessionStore as jest.Mock).mockReturnValue(sessionStore);
  return { gameStore, sessionStore, undoStore };
}

describe('ExportButton', () => {
  beforeEach(() => {
    // Mock clipboard API
    Object.assign(navigator, {
      clipboard: {
        writeText: jest.fn(() => Promise.resolve()),
      },
    });
  });

  afterEach(() => jest.clearAllMocks());

  it('renders nothing when no game is active', () => {
    setupStores(null);
    const { container } = render(<ExportButton />);
    expect(container.innerHTML).toBe('');
  });

  it('renders export button when game is active', () => {
    setupStores(makeGame());
    render(<ExportButton />);
    expect(screen.getByRole('button', { name: /export/i })).toBeInTheDocument();
  });

  it('copies text with all 4 player names to clipboard', async () => {
    setupStores(makeGame());
    render(<ExportButton />);
    fireEvent.click(screen.getByRole('button', { name: /export/i }));

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
    });

    const copiedText = (navigator.clipboard.writeText as jest.Mock).mock.calls[0][0];
    expect(copiedText).toContain('Alice');
    expect(copiedText).toContain('Bob');
    expect(copiedText).toContain('Carol');
    expect(copiedText).toContain('Dave');
  });

  it('copies text with transfer amounts from settlement', async () => {
    const { gameStore, undoStore } = setupStores(makeGame());

    // Add a hand to create balances and settlements
    runInAction(() =>
      gameStore.addHand(
        {
          winType: 'discard',
          winnerId: 'p1',
          discarderId: 'p2',
          faan: 3,
          discardMode: 'pays-all',
          createdAt: 1,
        },
        undoStore,
      ),
    );

    render(<ExportButton />);
    fireEvent.click(screen.getByRole('button', { name: /export/i }));

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
    });

    const copiedText = (navigator.clipboard.writeText as jest.Mock).mock.calls[0][0];
    // Text should include a settlement section with transfer amounts
    expect(copiedText).toContain('SETTLEMENT');
    // Should have $ sign indicating money amounts
    expect(copiedText).toMatch(/\$[\d.]+/);
  });

  it('shows "Copied!" confirmation after clicking', async () => {
    setupStores(makeGame());
    render(<ExportButton />);
    const button = screen.getByRole('button', { name: /export/i });

    expect(button).toHaveTextContent('Export');

    fireEvent.click(button);

    await waitFor(() => {
      expect(button).toHaveTextContent('Copied!');
    });

    // Should revert back to "Export" after 2 seconds
    await waitFor(
      () => {
        expect(button).toHaveTextContent('Export');
      },
      { timeout: 2500 },
    );
  });

  it('includes the session date in the exported text', async () => {
    setupStores(makeGame({ createdAt: 1658102400000 })); // 2022-07-18
    render(<ExportButton />);
    fireEvent.click(screen.getByRole('button', { name: /export/i }));

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
    });

    const copiedText = (navigator.clipboard.writeText as jest.Mock).mock.calls[0][0];
    expect(copiedText).toContain('Mahjong Session');
    expect(copiedText).toContain('2022-07-18');
  });

  it('includes standings section with balances', async () => {
    setupStores(makeGame());
    render(<ExportButton />);
    fireEvent.click(screen.getByRole('button', { name: /export/i }));

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
    });

    const copiedText = (navigator.clipboard.writeText as jest.Mock).mock.calls[0][0];
    expect(copiedText).toContain('STANDINGS');
    expect(copiedText).toContain('$0.00'); // All players start at $0
  });
});
