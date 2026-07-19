import { runInAction } from 'mobx';
import { UndoStore } from '../UndoStore';

describe('UndoStore', () => {
  let store: UndoStore;

  beforeEach(() => {
    store = new UndoStore();
  });

  describe('initial state', () => {
    it('starts with empty stacks', () => {
      expect(store.undoStack).toHaveLength(0);
      expect(store.redoStack).toHaveLength(0);
    });

    it('canUndo is false initially', () => {
      expect(store.canUndo).toBe(false);
    });

    it('canRedo is false initially', () => {
      expect(store.canRedo).toBe(false);
    });

    it('lastUndoLabel is null initially', () => {
      expect(store.lastUndoLabel).toBeNull();
    });
  });

  describe('push', () => {
    it('adds command to undoStack', () => {
      const cmd = { label: 'test', undo: jest.fn(), redo: jest.fn() };
      runInAction(() => store.push(cmd));
      expect(store.undoStack).toHaveLength(1);
      expect(store.canUndo).toBe(true);
    });

    it('clears redoStack on push', () => {
      const cmd1 = { label: 'c1', undo: jest.fn(), redo: jest.fn() };
      const cmd2 = { label: 'c2', undo: jest.fn(), redo: jest.fn() };
      runInAction(() => {
        store.push(cmd1);
        store.undo();
        store.push(cmd2);
      });
      expect(store.redoStack).toHaveLength(0);
      expect(store.canRedo).toBe(false);
    });

    it('enforces MAX_STACK_SIZE=50 by dropping oldest', () => {
      runInAction(() => {
        for (let i = 0; i < 55; i++) {
          store.push({ label: `cmd-${i}`, undo: jest.fn(), redo: jest.fn() });
        }
      });
      expect(store.undoStack).toHaveLength(50);
      expect(store.undoStack[0].label).toBe('cmd-5');
      expect(store.undoStack[49].label).toBe('cmd-54');
    });

    it('reports lastUndoLabel from the most recent command', () => {
      runInAction(() => {
        store.push({ label: 'first', undo: jest.fn(), redo: jest.fn() });
        store.push({ label: 'second', undo: jest.fn(), redo: jest.fn() });
      });
      expect(store.lastUndoLabel).toBe('second');
    });
  });

  describe('undo', () => {
    it('calls undo on the last command', () => {
      const undo = jest.fn();
      const cmd = { label: 'op', undo, redo: jest.fn() };
      runInAction(() => {
        store.push(cmd);
        store.undo();
      });
      expect(undo).toHaveBeenCalledTimes(1);
    });

    it('moves command to redoStack', () => {
      const cmd = { label: 'op', undo: jest.fn(), redo: jest.fn() };
      runInAction(() => {
        store.push(cmd);
        store.undo();
      });
      expect(store.undoStack).toHaveLength(0);
      expect(store.redoStack).toHaveLength(1);
      expect(store.canUndo).toBe(false);
      expect(store.canRedo).toBe(true);
    });

    it('does nothing when stack is empty', () => {
      expect(() => runInAction(() => store.undo())).not.toThrow();
    });

    it('undoes in LIFO order', () => {
      const order: string[] = [];
      const make = (label: string) => ({
        label,
        undo: () => order.push(label),
        redo: jest.fn(),
      });
      runInAction(() => {
        store.push(make('A'));
        store.push(make('B'));
        store.push(make('C'));
        store.undo();
        store.undo();
      });
      expect(order).toEqual(['C', 'B']);
    });
  });

  describe('redo', () => {
    it('calls redo on the last undone command', () => {
      const redo = jest.fn();
      const cmd = { label: 'op', undo: jest.fn(), redo };
      runInAction(() => {
        store.push(cmd);
        store.undo();
        store.redo();
      });
      expect(redo).toHaveBeenCalledTimes(1);
    });

    it('moves command back to undoStack', () => {
      const cmd = { label: 'op', undo: jest.fn(), redo: jest.fn() };
      runInAction(() => {
        store.push(cmd);
        store.undo();
        store.redo();
      });
      expect(store.undoStack).toHaveLength(1);
      expect(store.redoStack).toHaveLength(0);
    });

    it('does nothing when redoStack is empty', () => {
      expect(() => runInAction(() => store.redo())).not.toThrow();
    });
  });

  describe('undo/redo round-trip', () => {
    it('full A→B→C, undo×2, redo×2 restores state', () => {
      const log: string[] = [];
      const make = (label: string) => ({
        label,
        undo: () => log.push(`undo:${label}`),
        redo: () => log.push(`redo:${label}`),
      });

      runInAction(() => {
        store.push(make('A'));
        store.push(make('B'));
        store.push(make('C'));
        store.undo(); // C undone
        store.undo(); // B undone
        store.redo(); // B redone
        store.redo(); // C redone
      });

      expect(log).toEqual(['undo:C', 'undo:B', 'redo:B', 'redo:C']);
      expect(store.canUndo).toBe(true);
      expect(store.canRedo).toBe(false);
    });

    it('new push after undo clears redo stack', () => {
      const cmd = { label: 'op', undo: jest.fn(), redo: jest.fn() };
      const cmd2 = { label: 'new', undo: jest.fn(), redo: jest.fn() };
      runInAction(() => {
        store.push(cmd);
        store.undo();
        store.push(cmd2);
      });
      expect(store.canRedo).toBe(false);
      expect(store.undoStack).toHaveLength(1);
      expect(store.undoStack[0].label).toBe('new');
    });
  });
});
