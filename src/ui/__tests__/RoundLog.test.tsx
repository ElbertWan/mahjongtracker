import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { RoundLog } from '../RoundLog';
import { GameStore } from '../../stores/GameStore';
import * as GameContextModule from '../../stores/GameContext';
import type { Game, Hand, Player } from '../../domain/types';

// Mock useGameStore for testing
jest.mock('../../stores/GameContext', () => ({
  useGameStore: jest.fn(),
  GameStoreProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

function makeGame(overrides?: Partial<Game>): Game {
  const players: [Player, Player, Player, Player] = [
    { id: 'p1', name: 'Alice' },
    { id: 'p2', name: 'Bob' },
    { id: 'p3', name: 'Carol' },
    { id: 'p4', name: 'Dave' },
  ];
  return {
    id: 'g1',
    players,
    rateCents: 100,
    minFaan: 3,
    defaultDiscardMode: 'pays-all',
    hands: [],
    createdAt: 1_000_000,
    schemaVersion: 1,
    ...overrides,
  };
}

function makeHand(overrides?: Partial<Hand>): Hand {
  return {
    id: 'h1',
    seq: 1,
    winType: 'self-draw',
    winnerId: 'p1',
    discarderId: null,
    faan: 3,
    discardMode: null,
    createdAt: 1_000_001,
    voided: false,
    ...overrides,
  };
}

/**
 * Helper to set up GameStore for a test
 */
function setupGameStore(game?: Game | null): GameStore {
  const store = new GameStore();
  if (game) {
    store.setGame(game);
  }
  return store;
}

describe('RoundLog', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('renders "No game active" when no game is loaded', () => {
    const store = setupGameStore();
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);

    render(<RoundLog />);

    expect(screen.getByText(/no game active/i)).toBeInTheDocument();
  });

  it('renders hands in descending seq order (newest first)', () => {
    const game = makeGame({
      hands: [
        makeHand({ id: 'h1', seq: 1 }),
        makeHand({ id: 'h2', seq: 2 }),
        makeHand({ id: 'h3', seq: 3 }),
      ],
    });

    const store = setupGameStore(game);
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);

    render(<RoundLog />);

    // Check that seq numbers appear in descending order (newest first)
    const seqNumbers = screen.getAllByText(/^#\d+$/);
    expect(seqNumbers.length).toBe(3);
    // First hand should have highest seq (rendered first in DOM order, newest first)
    expect(seqNumbers[0].textContent).toBe('#3');
    expect(seqNumbers[1].textContent).toBe('#2');
    expect(seqNumbers[2].textContent).toBe('#1');
  });

  it('shows voided hands with VOIDED badge when toggle is on', () => {
    const game = makeGame({
      hands: [
        makeHand({ id: 'h1', seq: 1, voided: false }),
        makeHand({ id: 'h2', seq: 2, voided: true }),
      ],
    });

    const store = setupGameStore(game);
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);

    render(<RoundLog />);

    // Both hands should be rendered
    expect(screen.getAllByText(/^#[12]$/)).toHaveLength(2);
    // Voided badge should be visible
    expect(screen.getByText('VOIDED')).toBeInTheDocument();
  });

  it('hides voided hands when toggle is off', () => {
    const game = makeGame({
      hands: [
        makeHand({ id: 'h1', seq: 1, voided: false }),
        makeHand({ id: 'h2', seq: 2, voided: true }),
      ],
    });

    const store = setupGameStore(game);
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);

    render(<RoundLog />);

    // Initially both hands are shown
    expect(screen.getAllByText(/^#[12]$/)).toHaveLength(2);

    // Uncheck the "Show voided" toggle
    fireEvent.click(screen.getByRole('checkbox'));

    // Only non-voided hand should be shown
    expect(screen.getByText('#1')).toBeInTheDocument();
    expect(screen.queryByText('#2')).not.toBeInTheDocument();
    expect(screen.queryByText('VOIDED')).not.toBeInTheDocument();
  });

  it('shows "All hands voided" message when all hands are voided and toggle is off', () => {
    const game = makeGame({
      hands: [
        makeHand({ id: 'h1', seq: 1, voided: true }),
      ],
    });

    const store = setupGameStore(game);
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);

    render(<RoundLog />);

    // Uncheck the "Show voided" toggle
    fireEvent.click(screen.getByRole('checkbox'));

    // Should show "All hands voided"
    expect(screen.getByText(/all hands voided/i)).toBeInTheDocument();
  });

  it('shows "No hands recorded yet" when game has no hands', () => {
    const game = makeGame({ hands: [] });

    const store = setupGameStore(game);
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);

    render(<RoundLog />);

    expect(screen.getByText(/no hands recorded yet/i)).toBeInTheDocument();
  });

  it('passes hand to onEdit callback from HandRow', () => {
    const hand = makeHand({ id: 'h1', seq: 1 });
    const game = makeGame({ hands: [hand] });

    const store = setupGameStore(game);
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);

    render(<RoundLog />);

    // Click the Edit button
    fireEvent.click(screen.getByRole('button', { name: /edit/i }));

    // The modal should appear with the hand seq
    expect(screen.getByText(/Edit Hand #1/)).toBeInTheDocument();
  });

  it('can close the edit modal', () => {
    const hand = makeHand({ id: 'h1', seq: 1 });
    const game = makeGame({ hands: [hand] });

    const store = setupGameStore(game);
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);

    render(<RoundLog />);

    // Open the modal
    fireEvent.click(screen.getByRole('button', { name: /edit/i }));
    expect(screen.getByText(/Edit Hand #1/)).toBeInTheDocument();

    // Close the modal
    fireEvent.click(screen.getByRole('button', { name: /close/i }));
    expect(screen.queryByText(/Edit Hand #1/)).not.toBeInTheDocument();
  });
});
