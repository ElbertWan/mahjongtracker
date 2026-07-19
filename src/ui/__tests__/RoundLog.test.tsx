import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { RoundLog } from '../RoundLog';
import { GameStore } from '../../stores/GameStore';
import { UndoStore } from '../../stores/UndoStore';
import * as GameContextModule from '../../stores/GameContext';
import type { Game, Hand, Player } from '../../domain/types';

// Mock useGameStore and useUndoStore for testing
jest.mock('../../stores/GameContext', () => ({
  useGameStore: jest.fn(),
  useUndoStore: jest.fn(),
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
function setupStores(game?: Game | null): { store: GameStore; undoStore: UndoStore } {
  const store = new GameStore();
  const undoStore = new UndoStore();
  if (game) {
    store.setGame(game);
  }
  return { store, undoStore };
}

describe('RoundLog', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('renders "No game active" when no game is loaded', () => {
    const { store, undoStore } = setupStores();
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);
    (GameContextModule.useUndoStore as jest.Mock).mockReturnValue(undoStore);

    render(<RoundLog />);

    expect(screen.getByText(/no game active/i)).toBeInTheDocument();
  });

  it('renders hands in ascending seq order (chronological, oldest first)', () => {
    const game = makeGame({
      hands: [
        makeHand({ id: 'h1', seq: 1 }),
        makeHand({ id: 'h2', seq: 2 }),
        makeHand({ id: 'h3', seq: 3 }),
      ],
    });

    const { store, undoStore } = setupStores(game);
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);
    (GameContextModule.useUndoStore as jest.Mock).mockReturnValue(undoStore);

    render(<RoundLog />);

    // Check that seq numbers appear in ascending order (oldest first)
    const seqNumbers = screen.getAllByText(/^#\d+$/);
    expect(seqNumbers.length).toBe(3);
    // First hand should have lowest seq (rendered first in DOM order, oldest first)
    expect(seqNumbers[0].textContent).toBe('#1');
    expect(seqNumbers[1].textContent).toBe('#2');
    expect(seqNumbers[2].textContent).toBe('#3');
  });

  it('shows voided hands with VOIDED badge when toggle is on', () => {
    const game = makeGame({
      hands: [
        makeHand({ id: 'h1', seq: 1, voided: false }),
        makeHand({ id: 'h2', seq: 2, voided: true }),
      ],
    });

    const { store, undoStore } = setupStores(game);
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);
    (GameContextModule.useUndoStore as jest.Mock).mockReturnValue(undoStore);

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

    const { store, undoStore } = setupStores(game);
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);
    (GameContextModule.useUndoStore as jest.Mock).mockReturnValue(undoStore);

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

    const { store, undoStore } = setupStores(game);
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);
    (GameContextModule.useUndoStore as jest.Mock).mockReturnValue(undoStore);

    render(<RoundLog />);

    // Uncheck the "Show voided" toggle
    fireEvent.click(screen.getByRole('checkbox'));

    // Should show "All hands voided"
    expect(screen.getByText(/all hands voided/i)).toBeInTheDocument();
  });

  it('shows "No hands recorded yet" when game has no hands', () => {
    const game = makeGame({ hands: [] });

    const { store, undoStore } = setupStores(game);
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);
    (GameContextModule.useUndoStore as jest.Mock).mockReturnValue(undoStore);

    render(<RoundLog />);

    expect(screen.getByText(/no hands recorded yet/i)).toBeInTheDocument();
  });

  it('opens HandForm modal when Edit button is clicked', () => {
    const hand = makeHand({ id: 'h1', seq: 1 });
    const game = makeGame({ hands: [hand] });

    const { store, undoStore } = setupStores(game);
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);
    (GameContextModule.useUndoStore as jest.Mock).mockReturnValue(undoStore);

    render(<RoundLog />);

    // Tap the HandRow to open ActionSheet
    fireEvent.click(screen.getByText('#1').closest('[role="button"]')!);
    // Click the Edit button in ActionSheet
    fireEvent.click(screen.getByRole('button', { name: /edit/i }));

    // The HandForm modal should appear showing "Edit Hand" title
    expect(screen.getByText('Edit Hand')).toBeInTheDocument();
  });

  it('can close the edit modal by clicking Cancel', () => {
    const hand = makeHand({ id: 'h1', seq: 1 });
    const game = makeGame({ hands: [hand] });

    const { store, undoStore } = setupStores(game);
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);
    (GameContextModule.useUndoStore as jest.Mock).mockReturnValue(undoStore);

    render(<RoundLog />);

    // Tap the HandRow to open ActionSheet
    fireEvent.click(screen.getByText('#1').closest('[role="button"]')!);
    // Click the Edit button in ActionSheet
    fireEvent.click(screen.getByRole('button', { name: /edit/i }));
    expect(screen.getByText('Edit Hand')).toBeInTheDocument();

    // Close the modal by clicking Cancel in HandForm (find the second Cancel button)
    const cancelButtons = screen.getAllByRole('button', { name: /cancel/i });
    fireEvent.click(cancelButtons[cancelButtons.length - 1]); // Click the last Cancel button (from HandForm)
    expect(screen.queryByText('Edit Hand')).not.toBeInTheDocument();
  });

  it('calls store.voidHand with correct handId and undoStore when delete is confirmed', () => {
    const hand = makeHand({ id: 'h1', seq: 1 });
    const game = makeGame({ hands: [hand] });

    const { store, undoStore } = setupStores(game);

    jest.spyOn(store, 'voidHand');
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);
    (GameContextModule.useUndoStore as jest.Mock).mockReturnValue(undoStore);

    render(<RoundLog />);

    // Click on the hand row to open action sheet
    fireEvent.click(screen.getByText('#1'));

    // Click delete (first tap - shows confirmation)
    const deleteBtn = screen.getByRole('button', { name: /delete/i });
    fireEvent.click(deleteBtn);

    // Click delete again (second tap - confirms)
    fireEvent.click(deleteBtn);

    // Verify voidHand was called with correct args
    expect(store.voidHand).toHaveBeenCalledWith('h1', undoStore);
  });

  it('calls undoStore.undo when Undo button is clicked', () => {
    const hand = makeHand({ id: 'h1', seq: 1 });
    const game = makeGame({ hands: [hand] });

    const { store, undoStore } = setupStores(game);

    jest.spyOn(undoStore, 'undo');
    (GameContextModule.useGameStore as jest.Mock).mockReturnValue(store);
    (GameContextModule.useUndoStore as jest.Mock).mockReturnValue(undoStore);

    // Add a command to undo stack before rendering so undo is enabled
    undoStore.push({
      label: 'Test command',
      undo: jest.fn(),
      redo: jest.fn(),
    });

    render(<RoundLog />);

    // Undo button should be enabled (non-empty undo stack)
    const undoBtn = screen.getByRole('button', { name: /undo/i });
    expect(undoBtn).not.toBeDisabled();

    // Click Undo
    fireEvent.click(undoBtn);

    // Verify undo was called
    expect(undoStore.undo).toHaveBeenCalled();
  });
});
