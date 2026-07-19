'use client';

import React, { ReactNode, useEffect } from 'react';
import { GameStore } from './GameStore';
import { UndoStore } from './UndoStore';
import { SessionStore } from './SessionStore';
import { RootStore } from './RootStore';
import { IdbRepository } from '../persistence/idbRepository';

// ---------------------------------------------------------------------------
// Contexts
// ---------------------------------------------------------------------------

const GameStoreContext = React.createContext<GameStore | null>(null);
const UndoStoreContext = React.createContext<UndoStore | null>(null);
const SessionStoreContext = React.createContext<SessionStore | null>(null);
const RootStoreContext = React.createContext<RootStore | null>(null);

// ---------------------------------------------------------------------------
// AppProvider — full wiring: RootStore + IdbRepository + boot on mount
// Use this at the top of the component tree (layout.tsx body).
// ---------------------------------------------------------------------------

export function AppProvider({ children }: { children: ReactNode }) {
  // RootStore is created once per provider mount with IdbRepository.
  // This is a client component so IDB (browser-only) is always available.
  const [rootStore] = React.useState(() => new RootStore(new IdbRepository()));

  useEffect(() => {
    void rootStore.boot();
  }, [rootStore]);

  return (
    <RootStoreContext.Provider value={rootStore}>
      <GameStoreContext.Provider value={rootStore.gameStore}>
        <UndoStoreContext.Provider value={rootStore.undoStore}>
          <SessionStoreContext.Provider value={rootStore.sessionStore}>
            {children}
          </SessionStoreContext.Provider>
        </UndoStoreContext.Provider>
      </GameStoreContext.Provider>
    </RootStoreContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// GameStoreProvider — standalone (tests, Storybook, stories without IDB)
// ---------------------------------------------------------------------------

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

export function UndoStoreProvider({ children }: { children: ReactNode }) {
  const [undoStore] = React.useState(() => new UndoStore());
  return (
    <UndoStoreContext.Provider value={undoStore}>
      {children}
    </UndoStoreContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

export function useGameStore(): GameStore {
  const store = React.useContext(GameStoreContext);
  if (!store) throw new Error('useGameStore must be used within AppProvider or GameStoreProvider');
  return store;
}

export function useUndoStore(): UndoStore {
  const store = React.useContext(UndoStoreContext);
  if (!store) throw new Error('useUndoStore must be used within AppProvider or GameStoreProvider');
  return store;
}

export function useSessionStore(): SessionStore {
  const store = React.useContext(SessionStoreContext);
  if (!store) throw new Error('useSessionStore must be used within AppProvider');
  return store;
}

export function useRootStore(): RootStore {
  const store = React.useContext(RootStoreContext);
  if (!store) throw new Error('useRootStore must be used within AppProvider');
  return store;
}
