import { toJS } from 'mobx';
import type { DiscardMode, Game, Hand, Player, PlayerId, WinType } from '../domain/types';

const CURRENT_SCHEMA_VERSION = 1;

// ---------------------------------------------------------------------------
// Stored types (plain POJOs — no class instances, MobX-free)
// ---------------------------------------------------------------------------

export interface StoredGame {
  id: string;
  players: Array<{ id: string; name: string }>;
  rateCents: number;
  minFaan: number;
  defaultDiscardMode: string;
  hands: StoredHand[];
  createdAt: number;
  endedAt?: number;
  schemaVersion: number;
}

export interface StoredHand {
  id: string;
  seq: number;
  winType: string;
  winnerId: string | null;
  discarderId: string | null;
  faan: number;
  discardMode: string | null;
  createdAt: number;
  voided: boolean;
}

// ---------------------------------------------------------------------------
// Serialise (MobX observable → plain POJO for IDB)
// ---------------------------------------------------------------------------

export function toStored(game: Game): StoredGame {
  const plain = toJS(game) as Game;
  return {
    id: plain.id,
    players: plain.players.map((p) => ({ id: p.id, name: p.name })),
    rateCents: plain.rateCents,
    minFaan: plain.minFaan,
    defaultDiscardMode: plain.defaultDiscardMode,
    hands: plain.hands.map((h) => ({
      id: h.id,
      seq: h.seq,
      winType: h.winType,
      winnerId: h.winnerId,
      discarderId: h.discarderId,
      faan: h.faan,
      discardMode: h.discardMode,
      createdAt: h.createdAt,
      voided: h.voided,
    })),
    createdAt: plain.createdAt,
    ...(plain.endedAt !== undefined ? { endedAt: plain.endedAt } : {}),
    schemaVersion: plain.schemaVersion ?? CURRENT_SCHEMA_VERSION,
  };
}

// ---------------------------------------------------------------------------
// Migration — forward-compat upgrades keyed on schemaVersion
// ---------------------------------------------------------------------------

function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  const version = typeof raw['schemaVersion'] === 'number' ? raw['schemaVersion'] : 0;
  switch (version) {
    case 0:
      // v0 → v1: schemaVersion field didn't exist; add it
      return { ...raw, schemaVersion: 1 };
    default:
      return raw;
  }
}

// ---------------------------------------------------------------------------
// Structural validators
// ---------------------------------------------------------------------------

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0;
}

function isNonNegativeInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0;
}

const VALID_WIN_TYPES = new Set<string>(['self-draw', 'discard', 'draw']);
const VALID_DISCARD_MODES = new Set<string | null>(['pays-all', 'split', null]);

function validateStoredHand(raw: unknown, playerIds: Set<string>, minFaan: number): Hand | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const h = raw as Record<string, unknown>;

  if (!isNonEmptyString(h['id'])) return null;
  if (!isNonNegativeInt(h['seq'])) return null;
  if (!VALID_WIN_TYPES.has(h['winType'] as string)) return null;
  if (!isNonNegativeInt(h['faan'])) return null;
  if (typeof h['createdAt'] !== 'number') return null;
  if (typeof h['voided'] !== 'boolean') return null;
  if (!VALID_DISCARD_MODES.has(h['discardMode'] as string | null)) return null;

  const winType = h['winType'] as WinType;
  const winnerId = h['winnerId'];
  const discarderId = h['discarderId'];

  if (winType === 'draw') {
    if (winnerId !== null) return null;
    if (discarderId !== null) return null;
  } else {
    if (winnerId === null || !isNonEmptyString(winnerId) || !playerIds.has(winnerId)) return null;
    // Non-draw hands must meet minFaan (mirrors validateHand; skipMinFaanCheck is UI-only)
    if ((h['faan'] as number) < minFaan) return null;
  }

  if (winType === 'self-draw') {
    if (discarderId !== null) return null;
  } else if (winType === 'discard') {
    // Must have a valid discarderId that is not null and not the winner
    if (discarderId === null || !isNonEmptyString(discarderId) || !playerIds.has(discarderId as string)) {
      return null;
    }
    if (discarderId === winnerId) return null;
  }

  return {
    id: h['id'] as string,
    seq: h['seq'] as number,
    winType,
    winnerId: (winnerId as PlayerId) ?? null,
    discarderId: (discarderId as PlayerId) ?? null,
    faan: h['faan'] as number,
    discardMode: (h['discardMode'] as DiscardMode) ?? null,
    createdAt: h['createdAt'] as number,
    voided: h['voided'] as boolean,
  };
}

function validateStoredPlayer(raw: unknown): Player | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const p = raw as Record<string, unknown>;
  if (!isNonEmptyString(p['id'])) return null;
  if (!isNonEmptyString(p['name'])) return null;
  return { id: p['id'] as string, name: p['name'] as string };
}

// ---------------------------------------------------------------------------
// Deserialise with validation and migration (security boundary)
// ---------------------------------------------------------------------------

export function fromStored(rawInput: unknown): Game | null {
  try {
    if (typeof rawInput !== 'object' || rawInput === null) return null;

    // Apply migrations
    const migrated = migrate(rawInput as Record<string, unknown>);

    if (!isNonEmptyString(migrated['id'])) return null;
    if (typeof migrated['rateCents'] !== 'number' || !Number.isInteger(migrated['rateCents']) || migrated['rateCents'] <= 0) return null;
    if (!isNonNegativeInt(migrated['minFaan'])) return null;
    if (migrated['defaultDiscardMode'] !== 'pays-all' && migrated['defaultDiscardMode'] !== 'split') return null;
    if (typeof migrated['createdAt'] !== 'number') return null;
    if (!isNonNegativeInt(migrated['schemaVersion'])) return null;
    if (migrated['endedAt'] !== undefined && typeof migrated['endedAt'] !== 'number') return null;

    if (!Array.isArray(migrated['players']) || migrated['players'].length !== 4) return null;
    const players = migrated['players'].map(validateStoredPlayer);
    if (players.some((p) => p === null)) return null;

    const playerIds = new Set(players.map((p) => p!.id));
    if (playerIds.size !== 4) return null; // duplicate IDs

    if (!Array.isArray(migrated['hands'])) return null;
    // Drop individual corrupt hands rather than the whole game
    const hands: Hand[] = [];
    for (const rawHand of migrated['hands']) {
      const hand = validateStoredHand(rawHand, playerIds, migrated['minFaan'] as number);
      if (hand !== null) {
        hands.push(hand);
      }
    }

    const game: Game = {
      id: migrated['id'] as string,
      players: players as [Player, Player, Player, Player],
      rateCents: migrated['rateCents'] as number,
      minFaan: migrated['minFaan'] as number,
      defaultDiscardMode: migrated['defaultDiscardMode'] as DiscardMode,
      hands,
      createdAt: migrated['createdAt'] as number,
      schemaVersion: migrated['schemaVersion'] as number,
    };

    if (migrated['endedAt'] !== undefined) {
      game.endedAt = migrated['endedAt'] as number;
    }

    return game;
  } catch {
    // Any unexpected error → treat as corrupt, return null
    return null;
  }
}
