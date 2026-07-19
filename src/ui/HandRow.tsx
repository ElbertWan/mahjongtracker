'use client';

import React from 'react';
import { observer } from 'mobx-react-lite';
import type { Hand, Game } from '../domain/types';
import { paymentsForHand, faanToBase } from '../domain/scoring';
import { formatCents } from './format';

interface HandRowProps {
  hand: Hand;
  game: Game;
  onEdit?: (hand: Hand) => void;
  onDelete?: (handId: string) => void;
}

/**
 * HandRow — Display a single hand with seq, winner, payments, and actions.
 * Observes game/hand to recompute balances on any change.
 */
export const HandRow = observer(function HandRow({
  hand,
  game,
  onEdit,
  onDelete,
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

  const rowClass = hand.voided
    ? 'opacity-60 line-through bg-gray-100'
    : '';

  return (
    <div
      className={`flex items-center justify-between border-b p-4 ${rowClass}`}
    >
      {/* Seq and voided badge */}
      <div className="flex items-center gap-3">
        <span className="font-mono text-sm font-bold">#{hand.seq}</span>
        {hand.voided && (
          <span className="rounded bg-gray-400 px-2 py-1 text-xs font-semibold text-white">
            VOIDED
          </span>
        )}
      </div>

      {/* Hand details: winType, winner, discarder, faan, base */}
      <div className="flex gap-6 text-sm">
        <div>
          <div className="text-xs text-gray-600">Win Type</div>
          <div className="font-semibold">{hand.winType}</div>
        </div>
        <div>
          <div className="text-xs text-gray-600">Winner</div>
          <div className="font-semibold">{winnerName}</div>
        </div>
        {discarderName && (
          <div>
            <div className="text-xs text-gray-600">Discarder</div>
            <div className="font-semibold">{discarderName}</div>
          </div>
        )}
        <div>
          <div className="text-xs text-gray-600">Faan</div>
          <div className="font-semibold">{hand.faan}</div>
        </div>
        <div>
          <div className="text-xs text-gray-600">Base Points</div>
          <div className="font-semibold">{basePoints}</div>
        </div>
      </div>

      {/* Payment amounts (winner's gain) */}
      <div className="text-right">
        <div className="text-xs text-gray-600">Winner Gets</div>
        <div className="font-mono font-bold">
          {winnerGain > 0 ? '+' : ''}
          {formatCents(winnerGain)}
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        {onEdit && (
          <button
            onClick={() => onEdit(hand)}
            className="rounded bg-blue-500 px-3 py-1 text-sm font-semibold text-white hover:bg-blue-600"
          >
            Edit
          </button>
        )}
        {onDelete && (
          <button
            onClick={() => onDelete(hand.id)}
            className="rounded bg-red-500 px-3 py-1 text-sm font-semibold text-white hover:bg-red-600"
          >
            Delete
          </button>
        )}
      </div>
    </div>
  );
});
