'use client';

import React from 'react';
import { observer } from 'mobx-react-lite';
import type { Hand, Game } from '../domain/types';
import { paymentsForHand, faanToBase } from '../domain/scoring';
import { formatCents } from './format';
import styles from './HandRow.module.css';

interface HandRowProps {
  hand: Hand;
  game: Game;
  onTap?: (hand: Hand) => void;
}

/**
 * HandRow — Display a single hand with seq, winner, payments.
 * Tap row to open action sheet for edit/delete.
 * Observes game/hand to recompute balances on any change.
 */
export const HandRow = observer(function HandRow({
  hand,
  game,
  onTap,
}: HandRowProps) {
  const winnerName = hand.winnerId
    ? game.players.find((p) => p.id === hand.winnerId)?.name ?? 'Unknown'
    : 'Draw';

  const discarderName = hand.discarderId
    ? game.players.find((p) => p.id === hand.discarderId)?.name ?? 'Unknown'
    : null;

  const basePoints = faanToBase(hand.faan);
  const payments = paymentsForHand(hand, game);

  // Determine winner's total gain (sum of all payments to winner)
  const winnerGain = payments
    .filter((p) => p.toId === hand.winnerId)
    .reduce((sum, p) => sum + p.cents, 0);

  const handleClick = () => {
    onTap?.(hand);
  };

  return (
    <div
      className={`${styles.row} ${hand.voided ? styles.voided : ''}`}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          handleClick();
        }
      }}
    >
      {/* Seq and voided badge */}
      <div className={styles.seqGroup}>
        <span className={styles.seq}>#{hand.seq}</span>
        {hand.voided && <span className={styles.voidedBadge}>VOIDED</span>}
      </div>

      {/* Hand details: winType, winner, discarder, faan, base */}
      <div className={styles.details}>
        <div className={styles.detailGroup}>
          <div className={styles.detailLabel}>Win Type</div>
          <div className={styles.detailValue}>{hand.winType}</div>
        </div>
        <div className={styles.detailGroup}>
          <div className={styles.detailLabel}>Winner</div>
          <div className={styles.detailValue}>{winnerName}</div>
        </div>
        {discarderName && (
          <div className={styles.detailGroup}>
            <div className={styles.detailLabel}>Discarder</div>
            <div className={styles.detailValue}>{discarderName}</div>
          </div>
        )}
        <div className={styles.detailGroup}>
          <div className={styles.detailLabel}>Faan</div>
          <div className={`${styles.detailValue} ${styles.tabularNums}`}>
            {hand.faan}
          </div>
        </div>
        <div className={styles.detailGroup}>
          <div className={styles.detailLabel}>Base Points</div>
          <div className={`${styles.detailValue} ${styles.tabularNums}`}>
            {basePoints}
          </div>
        </div>
      </div>

      {/* Payment amounts (winner's gain) */}
      <div className={styles.paymentGroup}>
        <div className={styles.paymentLabel}>Winner Gets</div>
        <div
          className={`${styles.paymentAmount} ${
            winnerGain > 0 ? styles.positive : styles.negative
          }`}
        >
          {winnerGain > 0 ? '+' : ''}
          {formatCents(winnerGain)}
        </div>
      </div>
    </div>
  );
});
