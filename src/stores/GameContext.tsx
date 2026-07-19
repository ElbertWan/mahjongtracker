'use client';

import React, { ReactNode } from 'react';
import { GameStore } from './GameStore';
import { UndoStore } from './UndoStore';

/**
 * React context for GameStore.
 * Provides per-request game store instance to prevent SSR state bleed.
 */
const GameStoreContext = React.createContext<GameStore | null>(null);

/**
 * React context for UndoStore.
 * Provides undo/redo functionality for game mutations.
 */
const UndoStoreContext = React.createContext<UndoStore | null>(null);

/**
 * Provider component for GameStore.
 * Create a new store instance per provider to avoid cross-request state bleed.
 */
export function GameStoreProvider({ children }: { children: ReactNode }) {
  const [gameStore] = React.useState(() => new GameStore());
  const [undoStore] = React.useState(() => new UndoStore());

  return (
    <GameStoreContext.Provider value={gameStore}>
      <UndoStoreContext.Provider value={undoStore}>
        {children}
      </UndoStoreContext.Provider>
    </GameStoreContext.Provider>
  );
}

/**
 * Provider component for UndoStore (if using separately).
 */
export function UndoStoreProvider({ children }: { children: ReactNode }) {
  const [undoStore] = React.useState(() => new UndoStore());

  return (
    <UndoStoreContext.Provider value={undoStore}>
      {children}
    </UndoStoreContext.Provider>
  );
}

/**
 * Hook to access GameStore from context.
 * Throws if used outside GameStoreProvider.
 */
export function useGameStore(): GameStore {
  const store = React.useContext(GameStoreContext);
  if (!store) {
    throw new Error('useGameStore must be used within GameStoreProvider');
  }
  return store;
}

/**
 * Hook to access UndoStore from context.
 * Throws if used outside GameStoreProvider or UndoStoreProvider.
 */
export function useUndoStore(): UndoStore {
  const store = React.useContext(UndoStoreContext);
  if (!store) {
    throw new Error('useUndoStore must be used within GameStoreProvider or UndoStoreProvider');
  }
  return store;
}
