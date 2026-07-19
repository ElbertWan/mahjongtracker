'use client';

import React, { useState, useRef } from 'react';
import { observer } from 'mobx-react-lite';
import { useGameStore, useUndoStore } from '../stores';
import { HandRow } from './HandRow';
import { ActionSheet } from './ActionSheet';
import styles from './RoundLog.module.css';
import type { Hand } from '../domain/types';

/**
 * RoundLog — Display all hands in a game with edit/delete/undo capabilities.
 * Lists hands in descending seq order (newest first) by default.
 * Actions (edit/delete) are accessed via a bottom sheet on row tap.
 */
export const RoundLog = observer(function RoundLog() {
  const store = useGameStore();
  const undoStore = useUndoStore();
  const [showVoided, setShowVoided] = useState(true);
  const [editingHand, setEditingHand] = useState<Hand | null>(null);
  const [selectedHandForAction, setSelectedHandForAction] = useState<Hand | null>(null);
  const actionSheetRef = useRef<HTMLDivElement>(null);

  const game = store.game;
  if (!game) {
    return <div className={styles.container}>No game active</div>;
  }

  // Sort hands in descending seq order (newest first)
  const sortedHands = [...game.hands].sort((a, b) => b.seq - a.seq);
  const displayedHands = showVoided
    ? sortedHands
    : sortedHands.filter((h) => !h.voided);

  const handleRowTap = (hand: Hand) => {
    setSelectedHandForAction(hand);
  };

  const handleEdit = () => {
    if (selectedHandForAction) {
      setEditingHand(selectedHandForAction);
      // TODO: Open HandForm modal when S-4 is ready
    }
  };

  const handleDelete = () => {
    if (selectedHandForAction) {
      store.voidHand(selectedHandForAction.id, undoStore);
    }
  };

  const handleCloseActionSheet = () => {
    setSelectedHandForAction(null);
  };

  const handleUndo = () => {
    undoStore.undo();
  };

  return (
    <div className={styles.container}>
      {/* Header and controls */}
      <div className={styles.header}>
        <h2 className={styles.title}>Round Log</h2>
        <div className={styles.controls}>
          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={showVoided}
              onChange={(e) => setShowVoided(e.target.checked)}
              className={styles.checkbox}
            />
            <span>Show voided</span>
          </label>
          <button
            onClick={handleUndo}
            disabled={!undoStore.canUndo}
            className={styles.undoButton}
          >
            Undo
          </button>
        </div>
      </div>

      {/* Hands list */}
      {displayedHands.length === 0 ? (
        <div className={styles.emptyState}>
          {game.hands.length === 0
            ? 'No hands recorded yet'
            : 'All hands voided'}
        </div>
      ) : (
        <div className={styles.handsList}>
          {displayedHands.map((hand) => (
            <HandRow
              key={hand.id}
              hand={hand}
              game={game}
              onTap={handleRowTap}
            />
          ))}
        </div>
      )}

      {/* Action sheet for edit/delete */}
      <ActionSheet
        ref={actionSheetRef}
        isOpen={selectedHandForAction !== null}
        onClose={handleCloseActionSheet}
        handSeq={selectedHandForAction?.seq ?? 0}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />

      {/* Editing modal placeholder */}
      {editingHand && (
        <div className={styles.editModal}>
          <div className={styles.editModalContent}>
            <h3 className={styles.editModalTitle}>Edit Hand #{editingHand.seq}</h3>
            <p className={styles.editModalText}>
              Hand editing form (S-4 HandForm) will go here
            </p>
            <button
              onClick={() => setEditingHand(null)}
              className={styles.editModalButton}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
