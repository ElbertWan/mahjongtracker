'use client';

import React from 'react';
import { observer } from 'mobx-react-lite';
import { useGameStore, useRootStore, useSessionStore } from '../stores/GameContext';
import { formatCents } from './format';
import styles from './Settlement.module.css';

interface SettlementProps {
  onNewGame?: () => void;
}

export const Settlement = observer(({ onNewGame }: SettlementProps): React.ReactElement => {
  const gameStore = useGameStore();
  const rootStore = useRootStore();
  const sessionStore = useSessionStore();

  const game = sessionStore.getActiveGame();
  const transfers = sessionStore.activeGameSettlement;
  const balances = sessionStore.activeGameBalances;

  const handleEndGame = async (): Promise<void> => {
    if (!game || game.endedAt !== undefined) return;
    try {
      await rootStore.endActiveGame(Date.now());
    } catch {
      // endGame error is non-critical — game may already be ended
    }
  };

  if (!game) {
    return (
      <div className={styles.container}>
        <p className={styles.empty}>No active game.</p>
      </div>
    );
  }

  const playerName = (id: string): string =>
    game.players.find((p) => p.id === id)?.name ?? id;

  const isEnded = game.endedAt !== undefined;

  return (
    <div className={styles.container}>
      <h2 className={styles.title}>Settlement</h2>

      <section className={styles.section} aria-label="Standings">
        <h3 className={styles.sectionTitle}>Standings</h3>
        <ul className={styles.list}>
          {game.players.map((player) => {
            const balance = balances[player.id] ?? 0;
            return (
              <li key={player.id} className={styles.standingRow}>
                <span className={styles.playerName}>{player.name}</span>
                <span
                  className={`${styles.amount} ${balance >= 0 ? styles.positive : styles.negative}`}
                >
                  {formatCents(balance)}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={styles.section} aria-label="Transfers">
        <h3 className={styles.sectionTitle}>Who Pays Whom</h3>
        {transfers.length === 0 ? (
          <p className={styles.empty}>All square — no payments needed.</p>
        ) : (
          <ul className={styles.list}>
            {transfers.map((t, i) => (
              <li key={i} className={styles.transferRow}>
                <span className={styles.transferText}>
                  <strong>{playerName(t.fromId)}</strong>
                  {' pays '}
                  <strong>{playerName(t.toId)}</strong>
                </span>
                <span className={styles.amount}>{formatCents(t.cents)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={styles.actions}>
        {!isEnded && (
          <button className={styles.endButton} onClick={() => void handleEndGame()}>
            End Game
          </button>
        )}
        {onNewGame && (
          <button className={styles.newGameButton} onClick={onNewGame}>
            New Game
          </button>
        )}
      </div>
    </div>
  );
});

Settlement.displayName = 'Settlement';
