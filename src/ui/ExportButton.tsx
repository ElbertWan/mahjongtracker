'use client';

import React, { useState, useRef, useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import { useGameStore } from '../stores';
import { settle } from '../domain/settlement';
import { formatCents } from './format';
import styles from './ExportButton.module.css';

export const ExportButton = observer(function ExportButton(): React.ReactElement {
  const gameStore = useGameStore();
  const game = gameStore.game;
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  }, []);

  if (!game) {
    return <></>;
  }

  const balances = gameStore.balances;
  const pointBalances = gameStore.pointBalances;

  // Build sorted rows: leader first (highest balance)
  const rows = game.players
    .map((player) => ({
      player,
      balance: balances[player.id] ?? 0,
      points: pointBalances[player.id] ?? 0,
    }))
    .sort((a, b) => b.balance - a.balance);

  // Generate plain-text summary
  const generateSummary = (): string => {
    const dateStr = new Date(game.createdAt).toISOString().split('T')[0];

    // STANDINGS section
    let text = `=== Mahjong Session — ${dateStr} ===\n\n`;
    text += 'STANDINGS\n';

    for (const row of rows) {
      const sign = row.balance > 0 ? '+' : '';
      const pointsSign = row.points >= 0 ? '+' : '';
      text += `  ${row.player.name.padEnd(8)}${sign}${formatCents(row.balance).padStart(8)}  (${pointsSign}${row.points} pts)\n`;
    }

    // SETTLEMENT section
    const transfers = settle(balances);
    if (transfers.length > 0) {
      text += '\nSETTLEMENT\n';
      for (const transfer of transfers) {
        const fromPlayer = game.players.find((p) => p.id === transfer.fromId);
        const toPlayer = game.players.find((p) => p.id === transfer.toId);
        if (fromPlayer && toPlayer) {
          text += `  ${fromPlayer.name}  →  ${toPlayer.name.padEnd(8)}  ${formatCents(transfer.cents)}\n`;
        }
      }
    }

    return text;
  };

  const handleExport = async (): Promise<void> => {
    const text = generateSummary();

    // Try Web Share API first (mobile-friendly)
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Mahjong Session',
          text,
        });
        return;
      } catch (err) {
        // User cancelled share, fall back to clipboard
        if ((err as Error).name !== 'AbortError') {
          console.error('Share failed:', err);
        }
      }
    }

    // Fall back to clipboard
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  };

  return (
    <button
      className={styles.exportButton}
      onClick={handleExport}
      aria-label="Export session summary"
      title="Copy session summary to clipboard"
    >
      {copied ? '✓ Copied!' : '📋 Export'}
    </button>
  );
});

ExportButton.displayName = 'ExportButton';
