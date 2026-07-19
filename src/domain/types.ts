export type PlayerId = string;
export type WinType = 'self-draw' | 'discard' | 'draw';
export type DiscardMode = 'pays-all' | 'split';

export interface Player {
  id: PlayerId;
  name: string;
}

export interface Hand {
  id: string;
  seq: number;             // monotonic within a game; replay orders by this
  winType: WinType;
  winnerId: PlayerId | null; // null only for 'draw'
  discarderId: PlayerId | null;
  faan: number;
  discardMode: DiscardMode | null;
  createdAt: number;       // epoch ms, passed IN (never read Date in domain)
  voided: boolean;
}

export interface Game {
  id: string;
  players: [Player, Player, Player, Player];
  rateCents: number;               // $/base-point in cents
  minFaan: number;                 // default 3
  defaultDiscardMode: DiscardMode; // default 'pays-all'
  hands: Hand[];
  createdAt: number;
  endedAt?: number;
  schemaVersion: number;
}

export interface Payment {
  fromId: PlayerId;
  toId: PlayerId;
  cents: number;
}

export interface Transfer {
  fromId: PlayerId;
  toId: PlayerId;
  cents: number;
}

export type ValidationError =
  | { field: 'faan'; message: string }
  | { field: 'winType'; message: string }
  | { field: 'discardMode'; message: string }
  | { field: 'winnerId'; message: string }
  | { field: 'discarderId'; message: string }
  | { field: 'rateCents'; message: string };
