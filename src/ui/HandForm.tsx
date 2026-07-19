'use client';

import React, { useMemo, useState } from 'react';
import { observer } from 'mobx-react-lite';
import type { DiscardMode, Game, Hand, PlayerId, WinType } from '../domain/types';
import { paymentsForHand } from '../domain/scoring';
import { formatDelta } from './format';
import styles from './HandForm.module.css';

// ── Public types ──────────────────────────────────────────────────────────────

export interface HandFormSubmitParams {
  winType: WinType;
  winnerId: PlayerId | null;
  discarderId: PlayerId | null;
  faan: number;
  discardMode: DiscardMode | null;
}

interface HandFormProps {
  game: Game;
  onSubmit: (params: HandFormSubmitParams) => void;
  onCancel?: () => void;
  submitError?: string | null;
  initialHand?: Hand; // For edit mode: pre-populate form with existing hand data
}

// ── Internal constants ────────────────────────────────────────────────────────

const DRAW = '__draw__' as const;
type WinnerChoice = PlayerId | typeof DRAW;

const DEFAULT_FAAN_FALLBACK = 3;

// ── Helpers ───────────────────────────────────────────────────────────────────

function computePreview(
  game: Game,
  winnerChoice: WinnerChoice,
  winType: WinType | null,
  discarderId: PlayerId | null,
  faan: number,
): Record<PlayerId, number> | null {
  const isDraw = winnerChoice === DRAW;

  if (!isDraw && winType === null) return null;
  if (!isDraw && winType === 'discard' && discarderId === null) return null;

  const effectiveWinType: WinType = isDraw ? 'draw' : (winType ?? 'self-draw');

  const tempHand: Hand = {
    id: '',
    seq: 0,
    winType: effectiveWinType,
    winnerId: isDraw ? null : (winnerChoice as PlayerId),
    discarderId: effectiveWinType === 'discard' ? discarderId : null,
    faan,
    discardMode: null,
    createdAt: 0,
    voided: false,
  };

  const payments = paymentsForHand(tempHand, game);
  const deltas: Record<PlayerId, number> = {};
  for (const p of game.players) {
    deltas[p.id] = 0;
  }
  for (const pay of payments) {
    deltas[pay.fromId] -= pay.cents;
    deltas[pay.toId] += pay.cents;
  }
  return deltas;
}

// ── Component ─────────────────────────────────────────────────────────────────

export const HandForm = observer(
  ({ game, onSubmit, onCancel, submitError, initialHand }: HandFormProps): React.ReactElement => {
    const defaultFaan = game.minFaan > 0 ? game.minFaan : DEFAULT_FAAN_FALLBACK;

    // Initialize from hand if provided (edit mode), otherwise start empty
    const initialWinnerChoice: WinnerChoice | null = initialHand
      ? initialHand.winnerId ?? DRAW
      : null;
    const initialWinType: WinType | null = initialHand ? initialHand.winType : null;
    const initialDiscarderId: PlayerId | null = initialHand ? initialHand.discarderId : null;
    const initialFaan: number = initialHand ? initialHand.faan : defaultFaan;

    const [winnerChoice, setWinnerChoice] = useState<WinnerChoice | null>(initialWinnerChoice);
    const [winType, setWinType] = useState<WinType | null>(initialWinType);
    const [discarderId, setDiscarderId] = useState<PlayerId | null>(initialDiscarderId);
    const [faan, setFaan] = useState<number>(initialFaan);

    const isDraw = winnerChoice === DRAW;
    const winnerId: PlayerId | null = isDraw ? null : (winnerChoice ?? null);

    const isBelowMinFaan =
      !isDraw && game.minFaan > 0 && faan < game.minFaan;

    const isComplete = useMemo<boolean>(() => {
      if (winnerChoice === null) return false;
      if (isDraw) return true;
      if (winType === null) return false;
      if (winType === 'discard' && discarderId === null) return false;
      return true;
    }, [winnerChoice, isDraw, winType, discarderId]);

    const preview = useMemo<Record<PlayerId, number> | null>(() => {
      if (winnerChoice === null) return null;
      return computePreview(game, winnerChoice, winType, discarderId, faan);
    }, [game, winnerChoice, winType, discarderId, faan]);

    const nonWinnerPlayers = useMemo(
      () => game.players.filter((p) => p.id !== winnerId),
      [game.players, winnerId],
    );

    const handleWinnerSelect = (choice: WinnerChoice): void => {
      setWinnerChoice(choice);
      setWinType(null);
      setDiscarderId(null);
    };

    const handleWinTypeSelect = (type: WinType): void => {
      setWinType(type);
      if (type !== 'discard') setDiscarderId(null);
    };

    const handleFaanChange = (next: number): void => {
      if (next >= 0) setFaan(next);
    };

    const handleConfirm = (): void => {
      if (!isComplete) return;
      const effectiveWinType: WinType = isDraw ? 'draw' : (winType ?? 'self-draw');
      onSubmit({
        winType: effectiveWinType,
        winnerId: isDraw ? null : winnerId,
        discarderId: effectiveWinType === 'discard' ? discarderId : null,
        faan,
        discardMode: null,
      });
    };

    return (
      <div className={styles.form}>
        <h2 className={styles.title}>{initialHand ? 'Edit Hand' : 'Record Hand'}</h2>

        {/* Step 1 — Winner */}
        <section className={styles.section}>
          <p className={styles.prompt}>Who won?</p>
          <div className={styles.playerGrid}>
            {game.players.map((player) => (
              <button
                key={player.id}
                type="button"
                className={`${styles.playerBtn}${winnerChoice === player.id ? ` ${styles.selected}` : ''}`}
                onClick={() => handleWinnerSelect(player.id)}
              >
                {player.name}
              </button>
            ))}
            <button
              type="button"
              className={`${styles.playerBtn} ${styles.drawBtn}${winnerChoice === DRAW ? ` ${styles.selected}` : ''}`}
              onClick={() => handleWinnerSelect(DRAW)}
            >
              Draw
            </button>
          </div>
        </section>

        {/* Step 2 — Win type (only when a player won) */}
        {winnerChoice !== null && !isDraw && (
          <section className={styles.section}>
            <p className={styles.prompt}>How did they win?</p>
            <div className={styles.winTypeGrid}>
              <button
                type="button"
                className={`${styles.typeBtn}${winType === 'self-draw' ? ` ${styles.selected}` : ''}`}
                onClick={() => handleWinTypeSelect('self-draw')}
              >
                Self-draw
              </button>
              <button
                type="button"
                className={`${styles.typeBtn}${winType === 'discard' ? ` ${styles.selected}` : ''}`}
                onClick={() => handleWinTypeSelect('discard')}
              >
                Discard
              </button>
            </div>
          </section>
        )}

        {/* Step 3 — Discarder (only when discard selected) */}
        {winType === 'discard' && (
          <section className={styles.section}>
            <p className={styles.prompt}>Who discarded?</p>
            <div className={styles.playerGridWide}>
              {nonWinnerPlayers.map((player) => (
                <button
                  key={player.id}
                  type="button"
                  className={`${styles.playerBtn}${discarderId === player.id ? ` ${styles.selected}` : ''}`}
                  onClick={() => setDiscarderId(player.id)}
                >
                  {player.name}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Step 4 — Faan (shown once a player winner is selected) */}
        {winnerChoice !== null && !isDraw && (
          <section className={styles.section}>
            <p className={styles.prompt}>Faan</p>
            <div className={styles.faanStepper}>
              <button
                type="button"
                className={styles.stepBtn}
                onClick={() => handleFaanChange(faan - 1)}
                disabled={faan <= 0}
                aria-label="Decrease faan"
              >
                −
              </button>
              <input
                type="number"
                inputMode="numeric"
                className={styles.faanInput}
                value={faan}
                min={0}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val) && val >= 0) setFaan(val);
                }}
                aria-label="Faan value"
              />
              <button
                type="button"
                className={styles.stepBtn}
                onClick={() => handleFaanChange(faan + 1)}
                aria-label="Increase faan"
              >
                +
              </button>
            </div>
            {isBelowMinFaan && (
              <p className={styles.warning} role="alert">
                ⚠️ {faan} faan is below the minimum ({game.minFaan}). You can still confirm.
              </p>
            )}
          </section>
        )}

        {/* Live preview */}
        {preview && (
          <section className={styles.section}>
            <p className={styles.prompt}>This hand</p>
            <ul className={styles.previewList}>
              {game.players.map((player) => {
                const delta = preview[player.id] ?? 0;
                const cls = delta > 0 ? styles.gain : delta < 0 ? styles.loss : '';
                return (
                  <li key={player.id} className={`${styles.previewItem}${cls ? ` ${cls}` : ''}`}>
                    <span className={styles.playerName}>{player.name}</span>
                    <span className={styles.delta}>{formatDelta(delta)}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Submit error */}
        {submitError && (
          <p className={styles.submitError} role="alert">
            {submitError}
          </p>
        )}

        {/* Actions */}
        <div className={styles.actions}>
          {onCancel && (
            <button type="button" className={styles.cancelBtn} onClick={onCancel}>
              Cancel
            </button>
          )}
          <button
            type="button"
            className={styles.confirmBtn}
            onClick={handleConfirm}
            disabled={!isComplete}
            aria-disabled={!isComplete}
          >
            Confirm
          </button>
        </div>
      </div>
    );
  },
);

HandForm.displayName = 'HandForm';
