'use client';

import React, { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { useGameStore } from '../stores';
import { HandRow } from './HandRow';
import type { Hand } from '../domain/types';

/**
 * RoundLog — Display all hands in a game with edit/delete/undo capabilities.
 * Lists hands in descending seq order (newest first) by default.
 */
export const RoundLog = observer(function RoundLog() {
  const store = useGameStore();
  const [showVoided, setShowVoided] = useState(true);
  const [editingHand, setEditingHand] = useState<Hand | null>(null);

  const game = store.game;
  if (!game) {
    return <div className="p-4 text-gray-600">No game active</div>;
  }

  // Sort hands in descending seq order (newest first)
  const sortedHands = [...game.hands].sort((a, b) => b.seq - a.seq);
  const displayedHands = showVoided
    ? sortedHands
    : sortedHands.filter((h) => !h.voided);

  const handleEdit = (hand: Hand) => {
    setEditingHand(hand);
    // TODO: Open HandForm modal when S-4 is ready
  };

  const handleDelete = (handId: string) => {
    store.voidHand(handId);
  };

  const handleUndo = () => {
    store.undo();
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header and controls */}
      <div className="flex items-center justify-between border-b pb-4">
        <h2 className="text-2xl font-bold">Round Log</h2>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={showVoided}
              onChange={(e) => setShowVoided(e.target.checked)}
              className="h-4 w-4"
            />
            <span className="text-sm">Show voided</span>
          </label>
          <button
            onClick={handleUndo}
            disabled={store.canUndo()}
            className="rounded bg-gray-300 px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Undo
          </button>
        </div>
      </div>

      {/* Hands list */}
      {displayedHands.length === 0 ? (
        <div className="py-8 text-center text-gray-500">
          {game.hands.length === 0
            ? 'No hands recorded yet'
            : 'All hands voided'}
        </div>
      ) : (
        <div className="border rounded-lg shadow-sm">
          {displayedHands.map((hand) => (
            <HandRow
              key={hand.id}
              hand={hand}
              game={game}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* Editing modal placeholder */}
      {editingHand && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50">
          <div className="rounded bg-white p-8 shadow-lg">
            <h3 className="text-xl font-bold">Edit Hand #{editingHand.seq}</h3>
            <p className="py-4 text-gray-600">
              Hand editing form (S-4 HandForm) will go here
            </p>
            <button
              onClick={() => setEditingHand(null)}
              className="rounded bg-gray-300 px-4 py-2 text-sm font-semibold hover:bg-gray-400"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
