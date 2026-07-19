'use client';

import React, { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { useRootStore, useSessionStore } from '../stores/GameContext';
import { GameSetup } from '../ui/GameSetup';
import { RecordHand } from '../ui/RecordHand';
import { Standings } from '../ui/Standings';
import { RoundLog } from '../ui/RoundLog';
import { Settlement } from '../ui/Settlement';

type ActiveView = 'play' | 'settlement' | 'gameList';

const Home = observer(function Home() {
  const rootStore = useRootStore();
  const sessionStore = useSessionStore();
  const [view, setView] = useState<ActiveView>('play');
  const [showRecordHand, setShowRecordHand] = useState(false);

  const activeGame = sessionStore.getActiveGame();
  const isGameEnded = activeGame?.endedAt !== undefined;

  // ── No active game → setup screen ─────────────────────────────────────────
  if (!activeGame) {
    const hasPastGames = sessionStore.gameList.length > 0;
    return (
      <main style={{ minHeight: '100dvh', background: 'var(--bg-base)' }}>
        <GameSetup onGameCreated={() => setView('play')} />
        {hasPastGames && (
          <div style={{ textAlign: 'center', padding: '0.5rem' }}>
            <button
              onClick={() => setView('gameList')}
              style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', textDecoration: 'underline', minHeight: 'var(--tap-min)', padding: '0.5rem' }}
            >
              View past games
            </button>
          </div>
        )}
        {view === 'gameList' && (
          <GameList
            games={sessionStore.gameList}
            onSelect={async (id) => {
              await rootStore.setActiveGame(id);
              setView('play');
            }}
            onClose={() => setView('play')}
          />
        )}
      </main>
    );
  }

  // ── Active game ended → settlement screen ─────────────────────────────────
  if (isGameEnded) {
    return (
      <main style={{ minHeight: '100dvh', background: 'var(--bg-base)' }}>
        <Settlement
          onNewGame={async () => {
            await rootStore.setActiveGame(null);
            setView('play');
          }}
        />
        <div style={{ textAlign: 'center', padding: '0.5rem' }}>
          <button
            onClick={() => setView('gameList')}
            style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', textDecoration: 'underline', minHeight: 'var(--tap-min)', padding: '0.5rem' }}
          >
            View all games
          </button>
        </div>
        {view === 'gameList' && (
          <GameList
            games={sessionStore.gameList}
            onSelect={async (id) => {
              await rootStore.setActiveGame(id);
              setView('play');
            }}
            onClose={() => setView('play')}
          />
        )}
      </main>
    );
  }

  // ── Active game in progress, settlement preview ────────────────────────────
  if (view === 'settlement') {
    return (
      <main style={{ minHeight: '100dvh', background: 'var(--bg-base)' }}>
        <div style={{ padding: '0.75rem' }}>
          <button onClick={() => setView('play')} style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', fontSize: '0.95rem', minHeight: 'var(--tap-min)', padding: '0.5rem 0' }}>
            ← Back to game
          </button>
        </div>
        <Settlement
          onNewGame={async () => {
            await rootStore.setActiveGame(null);
            setView('play');
          }}
        />
      </main>
    );
  }

  // ── Record hand overlay ────────────────────────────────────────────────────
  if (showRecordHand) {
    return (
      <main style={{ minHeight: '100dvh', background: 'var(--bg-base)' }}>
        <RecordHand
          game={activeGame}
          onHandRecorded={() => setShowRecordHand(false)}
          onCancel={() => setShowRecordHand(false)}
        />
      </main>
    );
  }

  // ── Main play view ─────────────────────────────────────────────────────────
  return (
    <main style={{ minHeight: '100dvh', background: 'var(--bg-base)' }}>
      <Standings
        onRecordHand={() => setShowRecordHand(true)}
        onEndGame={() => setView('settlement')}
      />
      <RoundLog />
      <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', padding: '1rem' }}>
        <button
          onClick={() => setView('settlement')}
          style={{ padding: '0.75rem 1.25rem', background: 'var(--accent)', color: 'var(--accent-text)', border: 'none', borderRadius: 'var(--radius-sm)', cursor: 'pointer', fontWeight: 600, minHeight: 'var(--tap-min)' }}
        >
          View Settlement
        </button>
        <button
          onClick={() => setView('gameList')}
          style={{ padding: '0.75rem 1.25rem', background: 'none', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', cursor: 'pointer', color: 'var(--text-primary)', minHeight: 'var(--tap-min)' }}
        >
          All Games
        </button>
      </div>
      {view === 'gameList' && (
        <GameList
          games={sessionStore.gameList}
          onSelect={async (id) => {
            await rootStore.setActiveGame(id);
            setView('play');
          }}
          onClose={() => setView('play')}
        />
      )}
    </main>
  );
});

// ── GameList overlay ──────────────────────────────────────────────────────────

interface GameListProps {
  games: import('../domain/types').Game[];
  onSelect: (id: string) => Promise<void>;
  onClose: () => void;
}

function GameList({ games, onSelect, onClose }: GameListProps): React.ReactElement {
  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'var(--bg-overlay)',
        display: 'flex', alignItems: 'flex-end', zIndex: 100,
      }}
      onClick={onClose}
    >
      <div
        style={{ background: 'var(--bg-surface)', width: '100%', borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0', padding: '1rem', maxHeight: '60dvh', overflowY: 'auto' }}
        onClick={e => e.stopPropagation()}
      >
        <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)' }}>Games</h3>
        {games.length === 0 && <p style={{ color: 'var(--text-secondary)' }}>No games yet.</p>}
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {games.map(g => (
            <li
              key={g.id}
              onClick={() => void onSelect(g.id)}
              style={{
                padding: '0.75rem 0.5rem', borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}
            >
              <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                {g.players.map(p => p.name).join(', ')}
              </span>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {g.endedAt ? '✓ Ended' : '▶ Active'}
              </span>
            </li>
          ))}
        </ul>
        <button
          onClick={onClose}
          style={{ marginTop: '1rem', width: '100%', padding: '0.75rem', border: 'none', borderRadius: 'var(--radius-sm)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', cursor: 'pointer', fontWeight: 600, minHeight: 'var(--tap-min)' }}
        >
          Close
        </button>
      </div>
    </div>
  );
}

export default Home;
