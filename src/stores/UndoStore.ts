import { makeAutoObservable } from 'mobx';

export interface Command {
  label: string;
  undo(): void;
  redo(): void;
}

const MAX_STACK_SIZE = 50;

export class UndoStore {
  undoStack: Command[] = [];
  redoStack: Command[] = [];

  constructor() {
    makeAutoObservable(this);
  }

  push(command: Command): void {
    this.undoStack.push(command);
    if (this.undoStack.length > MAX_STACK_SIZE) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  undo(): void {
    const command = this.undoStack.pop();
    if (!command) return;
    command.undo();
    this.redoStack.push(command);
  }

  redo(): void {
    const command = this.redoStack.pop();
    if (!command) return;
    command.redo();
    this.undoStack.push(command);
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }

  get lastUndoLabel(): string | null {
    const last = this.undoStack[this.undoStack.length - 1];
    return last?.label ?? null;
  }
}
