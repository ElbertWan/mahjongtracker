'use client';

import React, { useState, useEffect } from 'react';
import styles from './ActionSheet.module.css';

interface ActionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  handSeq: number;
}

/**
 * ActionSheet — Bottom sheet for hand row actions (Edit/Delete).
 * Delete requires 2-tap confirmation to prevent accidental deletion in dim environments.
 */
export const ActionSheet = React.forwardRef<HTMLDivElement, ActionSheetProps>(
  function ActionSheet({ isOpen, onClose, onEdit, onDelete, handSeq }, ref) {
    const [deleteConfirming, setDeleteConfirming] = useState(false);

    // Reset confirm state when sheet closes or opens
    useEffect(() => {
      if (!isOpen) {
        setDeleteConfirming(false);
      }
    }, [isOpen]);

    const handleDeleteTap = () => {
      if (!deleteConfirming) {
        // First tap: show confirmation prompt
        setDeleteConfirming(true);
      } else {
        // Second tap: confirm deletion
        onDelete?.();
        setDeleteConfirming(false);
        onClose();
      }
    };

    const handleEditTap = () => {
      onEdit?.();
      onClose();
    };

    const handleBackdropClick = (e: React.MouseEvent) => {
      // Only close if clicking the backdrop itself, not content
      if (e.target === e.currentTarget) {
        onClose();
      }
    };

    return (
      <>
        {/* Backdrop */}
        {isOpen && (
          <div
            className={styles.backdrop}
            onClick={handleBackdropClick}
          />
        )}

        {/* Sheet container */}
        <div
          ref={ref}
          className={`${styles.sheet} ${isOpen ? styles.open : ''}`}
        >
          <div className={styles.content}>
            {/* Handle bar */}
            <div className={styles.handle} />

            {/* Title */}
            <div className={styles.header}>
              <h3 className={styles.title}>Hand #{handSeq}</h3>
            </div>

            {/* Actions */}
            <div className={styles.actions}>
              {/* Edit button */}
              {onEdit && (
                <button
                  className={styles.actionButton}
                  onClick={handleEditTap}
                >
                  <span className={styles.actionLabel}>✏️ Edit</span>
                </button>
              )}

              {/* Delete button with confirmation */}
              {onDelete && (
                <button
                  className={`${styles.actionButton} ${styles.deleteButton} ${
                    deleteConfirming ? styles.confirming : ''
                  }`}
                  onClick={handleDeleteTap}
                >
                  <span className={styles.actionLabel}>
                    {deleteConfirming ? '🗑️ Confirm Delete?' : '🗑️ Delete'}
                  </span>
                  {deleteConfirming && (
                    <span className={styles.confirmHint}>
                      Tap again to confirm
                    </span>
                  )}
                </button>
              )}
            </div>

            {/* Cancel button */}
            <button
              className={styles.cancelButton}
              onClick={onClose}
            >
              Cancel
            </button>
          </div>
        </div>
      </>
    );
  }
);

ActionSheet.displayName = 'ActionSheet';
