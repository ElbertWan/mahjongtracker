'use client';

import React from 'react';
import { observer } from 'mobx-react-lite';
import { useGameStore } from '../stores/GameContext';
import { Standings } from '../ui/Standings';

const Home = observer(function Home() {
  const store = useGameStore();

  // While the store is loading from IDB, show a minimal loading state
  if (!store.game) {
    return (
      <main style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100dvh' }}>
        <p style={{ color: 'var(--text-secondary, #9e9080)', fontSize: '18px' }}>
          Loading…
        </p>
      </main>
    );
  }

  return (
    <main style={{ minHeight: '100dvh' }}>
      <Standings />
    </main>
  );
});

export default Home;
