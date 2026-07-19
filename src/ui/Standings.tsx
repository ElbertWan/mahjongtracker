'use client';

import React from 'react';
import { observer } from 'mobx-react-lite';
import { useGameStore } from '../stores';
import { formatCents } from './format';
import { ExportButton } from './ExportButton';
import styles from './Standings.module.css';

// Player identity colors matching design tokens (index 0-3)
const PLAYER_COLORS = ['var(--player-1)', 'var(--player-2)', 'var(--player-3)', 'var(--player-4)'];

const RANK_ICONS = ['🥇', '🥈', '🥉', '💀'];

interface StandingsProps {
  onRecordHand?: () => void;
  onEndGame?: () => void;
}

export const Standings = observer(function Standings({
  onRecordHand,
  onEndGame,
}: StandingsProps): React.ReactElement {
  const store = useGameStore();
  const game = store.game;

  if (!game) {
    return (
      <div className={styles.empty} aria-label="No active game">
        No game active
      </div>
    );
  }

  const balances = store.balances;
  const pointBalances = store.pointBalances;

  // Build sorted rows: leader first (highest balance)
  const rows = game.players
    .map((player, playerIndex) => ({
      player,
      playerIndex,
      balance: balances[player.id] ?? 0,
      points: pointBalances[player.id] ?? 0,
    }))
    .sort((a, b) => b.balance - a.balance);

  // Invariant check (dev-time): sum of all balances === 0
  if (process.env.NODE_ENV !== 'production') {
    const sum = rows.reduce((s, r) => s + r.balance, 0);
    if (sum !== 0) {
      console.warn('[Standings] balance sum !== 0, got:', sum);
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.list} role="list" aria-label="Standings">
        {rows.map((row, rank) => {
          const isPositive = row.balance > 0;
          const isNegative = row.balance < 0;
          const amountClass = isPositive
            ? styles.positive
            : isNegative
              ? styles.negative
              : styles.zero;

          return (
            <div
              key={row.player.id}
              className={styles.row}
              role="listitem"
              aria-label={`${rank + 1}. ${row.player.name}, ${row.points >= 0 ? '+' : ''}${row.points} points, ${formatCents(row.balance)}`}
            >
              <span className={styles.rank} aria-hidden="true">
                {RANK_ICONS[rank]}
              </span>

              <span
                className={styles.name}
                style={{ color: PLAYER_COLORS[row.playerIndex] }}
              >
                {row.player.name}
              </span>

              <span
                className={`${styles.amount} ${amountClass}`}
                aria-label={`${isPositive ? 'plus' : ''}${formatCents(row.balance)}`}
              >
                {isPositive ? '+' : ''}{formatCents(row.balance)}
              </span>
              <span
                className={`${styles.points} ${amountClass}`}
                aria-label={`${row.points >= 0 ? 'plus ' : ''}${row.points} points`}
              >
                {row.points >= 0 ? '+' : ''}{row.points} pts
              </span>
            </div>
          );
        })}
      </div>

      <div className={styles.actions}>
        <ExportButton />
        <button
          className={styles.recordButton}
          onClick={onRecordHand}
          aria-label="Record hand"
        >
          ● Record Hand
        </button>
        <button
          className={styles.endButton}
          onClick={onEndGame}
          aria-label="End game"
        >
          End Game
        </button>
      </div>
    </div>
  );
});

Standings.displayName = 'Standings';
