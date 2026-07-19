'use client';

import React, { ReactNode } from 'react';
import { GameStore } from './GameStore';

/**
 * React context for GameStore.
 * Provides per-request game store instance to prevent SSR state bleed.
 */
const GameStoreContext = React.createContext<GameStore | null>(null);

/**
 * Provider component for GameStore.
 * Create a new store instance per provider to avoid cross-request state bleed.
 */
export function GameStoreProvider({ children }: { children: ReactNode }) {
  const [store] = React.useState(() => new GameStore());

  return (
    <GameStoreContext.Provider value={store}>
      {children}
    </GameStoreContext.Provider>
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
