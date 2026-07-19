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
      <main style={{ minHeight: '100dvh' }}>
        <GameSetup onGameCreated={() => setView('play')} />
        {hasPastGames && (
          <div style={{ textAlign: 'center', padding: '0.5rem' }}>
            <button
              onClick={() => setView('gameList')}
              style={{ background: 'none', border: 'none', color: '#1976d2', cursor: 'pointer', textDecoration: 'underline' }}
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
      <main style={{ minHeight: '100dvh' }}>
        <Settlement
          onNewGame={async () => {
            await rootStore.setActiveGame(null);
            setView('play');
          }}
        />
        <div style={{ textAlign: 'center', padding: '0.5rem' }}>
          <button
            onClick={() => setView('gameList')}
            style={{ background: 'none', border: 'none', color: '#1976d2', cursor: 'pointer', textDecoration: 'underline' }}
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
      <main style={{ minHeight: '100dvh' }}>
        <div style={{ padding: '0.75rem' }}>
          <button onClick={() => setView('play')} style={{ background: 'none', border: 'none', color: '#1976d2', cursor: 'pointer', fontSize: '0.95rem' }}>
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
      <main style={{ minHeight: '100dvh' }}>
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
    <main style={{ minHeight: '100dvh' }}>
      <Standings
        onRecordHand={() => setShowRecordHand(true)}
        onEndGame={() => setView('settlement')}
      />
      <RoundLog />
      <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', padding: '1rem' }}>
        <button
          onClick={() => setView('settlement')}
          style={{ padding: '0.5rem 1.25rem', background: '#1976d2', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}
        >
          View Settlement
        </button>
        <button
          onClick={() => setView('gameList')}
          style={{ padding: '0.5rem 1.25rem', background: 'none', border: '1px solid #ccc', borderRadius: '4px', cursor: 'pointer' }}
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
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
        display: 'flex', alignItems: 'flex-end', zIndex: 100,
      }}
      onClick={onClose}
    >
      <div
        style={{ background: 'white', width: '100%', borderRadius: '12px 12px 0 0', padding: '1rem', maxHeight: '60dvh', overflowY: 'auto' }}
        onClick={e => e.stopPropagation()}
      >
        <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', fontWeight: 600 }}>Games</h3>
        {games.length === 0 && <p style={{ color: '#999' }}>No games yet.</p>}
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {games.map(g => (
            <li
              key={g.id}
              onClick={() => void onSelect(g.id)}
              style={{
                padding: '0.75rem 0.5rem', borderBottom: '1px solid #eee', cursor: 'pointer',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}
            >
              <span style={{ fontWeight: 500 }}>
                {g.players.map(p => p.name).join(', ')}
              </span>
              <span style={{ fontSize: '0.8rem', color: '#999' }}>
                {g.endedAt ? '✓ Ended' : '▶ Active'}
              </span>
            </li>
          ))}
        </ul>
        <button
          onClick={onClose}
          style={{ marginTop: '1rem', width: '100%', padding: '0.75rem', border: 'none', borderRadius: '4px', background: '#f5f5f5', cursor: 'pointer', fontWeight: 600 }}
        >
          Close
        </button>
      </div>
    </div>
  );
}

export default Home;
