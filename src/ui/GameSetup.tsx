'use client';

import React, { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { useGameStore, useRootStore } from '../stores/GameContext';
import { DiscardMode } from '../domain/types';
import styles from './GameSetup.module.css';

interface GameSetupProps {
  onGameCreated?: (gameId: string) => void;
}

interface FormData {
  playerNames: [string, string, string, string];
  rateDollars: string;
  minFaan: string;
  discardMode: DiscardMode;
}

interface FormErrors {
  playerNames?: string[];
  rateDollars?: string;
  minFaan?: string;
  general?: string;
}

export const GameSetup = observer(({ onGameCreated }: GameSetupProps): React.ReactElement => {
  const gameStore = useGameStore();
  const rootStore = useRootStore();

  const [formData, setFormData] = useState<FormData>({
    playerNames: ['', '', '', ''],
    rateDollars: '0.10',
    minFaan: '3',
    discardMode: 'pays-all',
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePlayerNameChange = (index: number, value: string): void => {
    const newNames: [string, string, string, string] = [...formData.playerNames] as [
      string,
      string,
      string,
      string
    ];
    newNames[index] = value;
    setFormData(prev => ({ ...prev, playerNames: newNames }));
    if (errors.playerNames?.[index]) {
      const newPlayerErrors = [...(errors.playerNames || [])];
      newPlayerErrors[index] = '';
      setErrors(prev => ({ ...prev, playerNames: newPlayerErrors }));
    }
  };

  const handleRateDollarsChange = (value: string): void => {
    setFormData(prev => ({ ...prev, rateDollars: value }));
    if (errors.rateDollars) {
      setErrors(prev => ({ ...prev, rateDollars: '' }));
    }
  };

  const handleMinFaanChange = (value: string): void => {
    setFormData(prev => ({ ...prev, minFaan: value }));
    if (errors.minFaan) {
      setErrors(prev => ({ ...prev, minFaan: '' }));
    }
  };

  const handleDiscardModeChange = (mode: DiscardMode): void => {
    setFormData(prev => ({ ...prev, discardMode: mode }));
  };

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    const playerErrors: string[] = [];
    formData.playerNames.forEach((name, index) => {
      if (name.trim().length === 0) {
        playerErrors[index] = `Player ${index + 1} name is required`;
      } else if (name.trim().length > 50) {
        playerErrors[index] = 'Name cannot exceed 50 characters';
      }
    });
    if (playerErrors.some(e => e)) {
      newErrors.playerNames = playerErrors;
    }

    const rateDollars = parseFloat(formData.rateDollars);
    if (isNaN(rateDollars) || rateDollars <= 0) {
      newErrors.rateDollars = 'Rate must be a positive number';
    } else if (rateDollars > 1000) {
      newErrors.rateDollars = 'Rate seems too high (max $1000)';
    }

    const minFaan = parseInt(formData.minFaan, 10);
    if (isNaN(minFaan) || minFaan < 0) {
      newErrors.minFaan = 'Min faan must be non-negative';
    } else if (minFaan > 13) {
      newErrors.minFaan = 'Min faan cannot exceed 13';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const rateCents = Math.round(parseFloat(formData.rateDollars) * 100);
      const minFaan = parseInt(formData.minFaan, 10);

      const game = gameStore.startGame(
        formData.playerNames,
        rateCents,
        minFaan,
        formData.discardMode,
        Date.now(),
      );

      await rootStore.startGame(game);

      if (onGameCreated) {
        onGameCreated(game.id);
      }
    } catch (error) {
      setErrors({
        general: error instanceof Error ? error.message : 'Failed to create game',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.container}>
      <form onSubmit={handleSubmit} className={styles.form}>
        <h1 className={styles.title}>Set Up New Game</h1>

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Players</legend>

          {[0, 1, 2, 3].map(index => (
            <div key={index} className={styles.inputGroup}>
              <label htmlFor={`player-${index}`} className={styles.label}>
                Player {index + 1}
              </label>
              <input
                id={`player-${index}`}
                type="text"
                value={formData.playerNames[index]}
                onChange={e => handlePlayerNameChange(index, e.target.value)}
                placeholder={`Enter player ${index + 1} name`}
                maxLength={50}
                className={`${styles.input} ${errors.playerNames?.[index] ? styles.inputError : ''}`}
                disabled={isSubmitting}
                autoComplete="off"
              />
              {errors.playerNames?.[index] && (
                <span className={styles.error}>{errors.playerNames[index]}</span>
              )}
            </div>
          ))}
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Game Settings</legend>

          <div className={styles.inputGroup}>
            <label htmlFor="rate" className={styles.label}>
              Rate per Point ($)
            </label>
            <input
              id="rate"
              type="number"
              inputMode="decimal"
              value={formData.rateDollars}
              onChange={e => handleRateDollarsChange(e.target.value)}
              step="0.01"
              min="0.01"
              max="1000"
              className={`${styles.input} ${errors.rateDollars ? styles.inputError : ''}`}
              disabled={isSubmitting}
            />
            {errors.rateDollars && <span className={styles.error}>{errors.rateDollars}</span>}
            <span className={styles.hint}>Default: $0.10 = 10 cents per point</span>
          </div>

          <div className={styles.inputGroup}>
            <label htmlFor="minFaan" className={styles.label}>
              Minimum Faan to Win
            </label>
            <input
              id="minFaan"
              type="number"
              inputMode="numeric"
              value={formData.minFaan}
              onChange={e => handleMinFaanChange(e.target.value)}
              min="0"
              max="13"
              className={`${styles.input} ${errors.minFaan ? styles.inputError : ''}`}
              disabled={isSubmitting}
            />
            {errors.minFaan && <span className={styles.error}>{errors.minFaan}</span>}
          </div>

          <div className={styles.inputGroup}>
            <legend className={styles.sublabel}>Discard Payment Mode</legend>
            <div className={styles.radioGroup}>
              <label className={styles.radioLabel}>
                <input
                  type="radio"
                  value="pays-all"
                  checked={formData.discardMode === 'pays-all'}
                  onChange={() => handleDiscardModeChange('pays-all')}
                  disabled={isSubmitting}
                  className={styles.radio}
                />
                <span>Discarder Pays All</span>
              </label>
              <label className={styles.radioLabel}>
                <input
                  type="radio"
                  value="split"
                  checked={formData.discardMode === 'split'}
                  onChange={() => handleDiscardModeChange('split')}
                  disabled={isSubmitting}
                  className={styles.radio}
                />
                <span>Split Payment</span>
              </label>
            </div>
          </div>
        </fieldset>

        {errors.general && <div className={styles.generalError}>{errors.general}</div>}

        <button type="submit" disabled={isSubmitting} className={styles.submitButton}>
          {isSubmitting ? 'Creating Game...' : 'Start Game'}
        </button>
      </form>
    </div>
  );
});

GameSetup.displayName = 'GameSetup';
