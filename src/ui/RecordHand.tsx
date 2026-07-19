'use client';

import React, { useState } from 'react';
import { observer } from 'mobx-react-lite';
import type { Game, Hand } from '../domain/types';
import { useGameStore, useUndoStore } from '../stores';
import { HandForm, type HandFormSubmitParams } from './HandForm';
import styles from './RecordHand.module.css';

interface RecordHandProps {
  game: Game;
  onHandRecorded?: (hand: Hand) => void;
  onCancel?: () => void;
}

/**
 * RecordHand — page-level wrapper that turns a HandForm submission into a
 * committed hand via GameStore.addHand. createdAt is stamped here, at the
 * action boundary, so the domain stays clock-free.
 */
export const RecordHand = observer(
  ({ game, onHandRecorded, onCancel }: RecordHandProps): React.ReactElement => {
    const gameStore = useGameStore();
    const undoStore = useUndoStore();
    const [submitError, setSubmitError] = useState<string | null>(null);

    const handleSubmit = (params: HandFormSubmitParams): void => {
      setSubmitError(null);
      try {
        const isBelowMin =
          params.winType !== 'draw' && params.faan < game.minFaan;

        const hand = gameStore.addHand(
          { ...params, createdAt: Date.now() },
          undoStore,
          { skipMinFaanCheck: isBelowMin },
        );
        onHandRecorded?.(hand);
      } catch (err) {
        setSubmitError(
          err instanceof Error ? err.message : 'Failed to record hand',
        );
      }
    };

    return (
      <div className={styles.container}>
        <HandForm
          game={game}
          onSubmit={handleSubmit}
          {...(onCancel !== undefined ? { onCancel } : {})}
          submitError={submitError}
        />
      </div>
    );
  },
);

RecordHand.displayName = 'RecordHand';
