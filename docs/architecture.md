# Architecture — Hong Kong Mahjong Scoring App

> Status: the domain, store, and persistence layers are implemented; UI is partially
> wired. This document is the top-level reference tying the per-story plans in
> `docs/plans/S-*.md` together. It documents the **actual** shipped architecture, not a
> greenfield proposal.

## 0. Stack (as built)

- **Next.js 14 (App Router)** + **React 18** — static, client-only. No backend, no accounts, no network.
- **MobX 6** + **mobx-react-lite** for state; components are `observer`s.
- **TypeScript strict** — `strict: true`, `noImplicitAny`, `exactOptionalPropertyTypes`, `noUnusedLocals/Parameters`. **No `any`** in source.
- **IndexedDB** via `idb` for persistence; `fake-indexeddb` for tests.
- **PWA** via `next-pwa` so the app installs and runs fully offline on a phone.
- **Test runner: Jest** (`ts-jest`, `jest-environment-jsdom`) + Testing Library.
  ⚠️ The kickoff brief said Vitest; the repo standardized on Jest before this doc.
  See §5 and the note in the delivery message. All test guidance below assumes Jest.

## 1. Directory / file structure

```
src/
  domain/            # PURE, framework-free scoring engine — no MobX, no React, no Date, no I/O
    types.ts         # Player, Hand, Game, Payment, Transfer, ValidationError, unions
    money.ts         # the ONLY file allowed to divide/round cents (baseToCents, halfFloor)
    scoring.ts       # faanToBase, paymentsForHand, deltaPerPlayer, validateHand
    settlement.ts    # settle() — greedy minimum-transfer debt simplification
    replay.ts        # computeBalances / computePointBalances (pure reducers over hands)
    index.ts
  stores/            # MobX observable state; orchestrates domain + persistence
    GameStore.ts     # active game + hand mutations (add/edit/void), derived balances
    SessionStore.ts  # multi-game registry (Map<id,Game>) + activeGameId
    UndoStore.ts     # command-pattern undo/redo stack (cap 50)
    RootStore.ts     # composition root: boot, start/switch/delete game, debounced autosave
    GameContext.tsx  # React context providers + hooks (useGameStore, useUndoStore, ...)
    index.ts
  persistence/       # storage boundary — plain POJOs only cross this line
    repository.ts    # Repository interface + InMemoryRepository (tests/SSR)
    idbRepository.ts # IndexedDB implementation (idb)
    serialize.ts     # toStored / fromStored — serialization + validation + migration
    index.ts
  ui/                # React components (observers), CSS modules, formatters
    Standings.tsx  RoundLog.tsx  HandRow.tsx  HandForm.tsx  RecordHand.tsx  ActionSheet.tsx
    format.ts        # formatCents / formatDelta (cents → display string)
    *.module.css
    index.ts
  app/               # Next App Router shell
    layout.tsx  page.tsx
docs/
  architecture.md    # this file
  design/            # UI design spec
  plans/S-1..S-9.md  # per-story implementation plans
```

**Layering rule (enforced by review):** `domain` imports nothing from `stores`, `ui`,
`persistence`, MobX, React, or `Date`. Dependencies point inward:
`ui → stores → domain` and `stores → persistence → domain`.

## 2. Data models (source of truth: `src/domain/types.ts`)

```ts
type PlayerId = string;
type WinType = 'self-draw' | 'discard' | 'draw';
type DiscardMode = 'pays-all' | 'split';   // split = discarder + ½ each other two

interface Player { id: PlayerId; name: string; }

interface Hand {
  id: string;
  seq: number;                 // monotonic within a game; replay orders by seq, not array order
  winType: WinType;
  winnerId: PlayerId | null;   // null ONLY for 'draw'
  discarderId: PlayerId | null;
  faan: number;
  discardMode: DiscardMode | null;  // null → fall back to game.defaultDiscardMode
  createdAt: number;           // epoch ms, PASSED IN by caller — domain never reads Date
  voided: boolean;             // soft-delete; excluded from replay but kept in log
}

interface Game {
  id: string;
  players: [Player, Player, Player, Player];  // fixed 4-tuple
  rateCents: number;           // cents per base-point
  minFaan: number;             // default 3, configurable
  defaultDiscardMode: DiscardMode;
  hands: Hand[];
  createdAt: number;
  endedAt?: number;
  schemaVersion: number;       // for migration
}

interface Payment  { fromId; toId; cents: number; }  // per-hand money leg
interface Transfer { fromId; toId; cents: number; }  // settlement leg
```

### Scoring rules (implemented in `scoring.ts`)

- **Faan → base points**, table-driven: `0→1 1→2 2→4 3→8 4→16 5→32 6→64 7-9→128 10+→256`.
- **Money in integer cents only.** `baseToCents(base, rateCents) = base × rateCents`.
  No float dollars ever accumulate; formatting to `$` happens only at the UI edge (`ui/format.ts`).
- **Payment modes** (winner receives `2 × full` on a discard, `3 × full` on self-draw):
  - **self-draw** → each of the 3 losers pays `full`.
  - **discard + pays-all** → discarder pays `2 × full`.
  - **discard + split** → the two non-discard losers each pay `halfFloor(full)`; the
    **discarder pays the remainder** (`2·full − 2·eachHalf`) so the winner gets exactly
    `2·full` and the hand stays zero-sum despite the floor.
- **Draw** → `paymentsForHand` returns `[]`; hand still logged.
- **Minimum faan** enforced in `validateHand` (skippable via `skipMinFaanCheck` for a
  UI "override" path only; the persistence validator does NOT skip it).

**Zero-sum invariant:** for every hand, `Σ deltaPerPlayer = 0`. Guaranteed structurally
because every `Payment` debits `fromId` and credits `toId` by the same `cents`, and the
split remainder is assigned to the discarder rather than dropped.

## 3. State management (MobX)

- **GameStore** — holds the active `Game | null`. Mutations `addHand / editHand / voidHand`
  validate via `validateHand` before applying, and push a `Command` onto the UndoStore.
  Derived getters `balances` / `pointBalances` recompute from `replay.ts` (pure, memoized by MobX).
  `addHand` assigns `seq = maxSeq + 1` and `id = crypto.randomUUID()`.
- **SessionStore** — `Map<string, Game>` of all games + `activeGameId`; `gameList` sorted
  by `createdAt` desc; `loadFromRepo` hydrates from the Repository inside `runInAction`.
- **UndoStore** — command-pattern `{label, undo(), redo()}` dual-stack, cap 50, redo cleared
  on new push. `canUndo/canRedo/lastUndoLabel` drive the UI. Cleared on game switch.
- **RootStore** — composition root. `boot()` loads session + active game. `startGame /
  setActiveGame / deleteGame` keep SessionStore, GameStore, UndoStore, and the repo in sync.
  **Debounced autosave (300 ms):** a `reaction` watches a hand-fingerprint string and writes
  `toJS(game)` through the repo, so the observable graph is stripped before it hits IDB.
- **GameContext.tsx** — provides the RootStore/stores via React context; components consume
  through hooks and are wrapped in `observer(...)`.

**Why derive instead of store balances:** balances/settlement are always recomputed from the
hand log (single source of truth). Edits, voids, and undo therefore need no cache
invalidation — recompute is cheap for a session's worth of hands.

## 4. Persistence strategy

- **IndexedDB, not localStorage.** Rationale: structured records, no 5 MB string cap, async
  (won't block the UI thread), and clean multi-game storage. `localStorage` is not used.
- **Schema:** DB `mahjong-scoring` v1, object stores `games` (keyPath `id`) and `meta`
  (keyPath `key`, holds `activeGameId`).
- **Repository interface** (`repository.ts`) decouples stores from IDB:
  `saveGame / loadAll / deleteGame / getActiveGameId / setActiveGameId`.
  `InMemoryRepository` backs tests and any SSR/no-IDB path; `IdbRepository` is the real one.
- **Serialization boundary (`serialize.ts`) is the security boundary.**
  - `toStored(game)` → plain POJO (via `toJS`, explicit field copy — no class instances).
  - `fromStored(raw)` **validates every field structurally**, runs `migrate()` keyed on
    `schemaVersion`, drops individually-corrupt hands (rather than losing the whole game),
    and returns `null` for an unrecoverable game. Never trusts stored bytes.
- **Migration:** `migrate()` switch on `schemaVersion` (v0→v1 adds the field). New schema
  changes add a case and bump `CURRENT_SCHEMA_VERSION`.

## 5. Test strategy (Jest)

- **Engine unit tests** (`domain/__tests__`): faan table incl. boundaries (0, 6, 7, 9, 10, big),
  each payment mode, draw = no payment, split-floor remainder to discarder, `validateHand`
  branches (draw nulls, self-draw null discarder, discard ≠ winner, minFaan, bad rate).
- **Property / invariant tests:** for arbitrary valid hands and games, assert
  `Σ deltaPerPlayer(hand) === 0` and `Σ computeBalances(game) === 0`. Assert winner nets
  exactly `+2·full` (discard) / `+3·full` (self-draw). Use table-generated cases (and/or
  `fast-check` if added) to fuzz faan, rate, mode.
- **Settlement tests:** transfers reconcile to input balances, count ≤ n−1, never a
  self-transfer, all-zero balances → no transfers.
- **Serialization tests:** round-trip `toStored → fromStored`; corrupt/missing fields →
  `null` or dropped hand; migration v0→v1; malicious/extra fields ignored.
- **Store tests:** add/edit/void + undo/redo restore exact balances; autosave reaction fires;
  session switch clears undo.
- **UI tests** (Testing Library): live preview matches engine, min-faan override path, log
  edit/delete/undo. Money always rendered via `format.ts` — never hand-formatted in components.

## 6. File scope per story

Detailed plans live in `docs/plans/S-*.md`; this table is the at-a-glance file scope so
engineers know what each story may touch. Stories touching validation, user input, or stored
data are **security-flagged** for review.

| Story | Area | Primary file scope | Sec |
|---|---|---|---|
| **S-1** | Project scaffold | `package.json`, `tsconfig.json`, `next.config.js`, `jest.config.js`, `.eslintrc.json`, `src/app/layout.tsx`, `src/app/page.tsx` | |
| **S-2** | Domain scoring engine (critical path) | `src/domain/{types,money,scoring,settlement,replay,index}.ts` + `domain/__tests__/*` | ✅ |
| **S-3** | Game setup | `src/ui/GameSetup.tsx` (+ css), wire in `app/page.tsx`; consumes `RootStore.startGame`; validates player names/rate/minFaan | ✅ |
| **S-4** | Record hand + live preview | `src/ui/{RecordHand,HandForm}.tsx` (+ css); `GameStore.addHand`; preview via `deltaPerPlayer` | ✅ |
| **S-5** | Round log (edit/delete/undo) | `src/ui/{RoundLog,HandRow,ActionSheet}.tsx` (+ css); `GameStore.editHand/voidHand`, `UndoStore` | ✅ |
| **S-6** | Standings | `src/ui/{Standings,format}.tsx/.ts` (+ css); `GameStore.balances/pointBalances` | |
| **S-7** | Settlement (minimum transfers) | `src/domain/settlement.ts` (done); `src/ui/Settlement.tsx` (+ css) consuming `settle(balances)` | ✅ |
| **S-8** | Persistence & multi-game sessions | `src/persistence/{repository,idbRepository,serialize,index}.ts`; `stores/{SessionStore,RootStore}.ts` | ✅ |
| **S-9** | Export | `src/ui/Export.tsx` + `src/domain` or `src/lib` export helper (JSON + CSV from hand log); uses `toStored` shape | |

### Remaining work (as of this doc)

- Domain (S-2), settlement algo (S-7 engine), stores (S-4/S-5 logic), persistence (S-8): **done**.
- **UI wiring incomplete:** `app/page.tsx` currently renders only `Standings`. Record-hand,
  round-log, game-setup, settlement, and export UIs need to be composed into the page/nav and
  exported from `src/ui/index.ts` (only `Standings` is exported today).
- **Settlement UI (S-7)** and **Export (S-9)** components are not yet present.
- Confirm `RootStore` is instantiated with `IdbRepository` and `boot()`ed at app start (via `GameContext`).

## 7. Key decisions (rationale)

1. **Cents everywhere; format at the edge.** Eliminates float drift; the split-remainder rule
   keeps zero-sum exact under flooring.
2. **Hand log is the single source of truth.** Balances/settlement are derived, so undo/edit/void
   need no cache bookkeeping.
3. **`seq` orders replay, not array position.** Insert/void/edit stay order-stable.
4. **Domain is pure and `Date`-free** (`createdAt` injected) → deterministic, trivially testable.
5. **Serialization validates on read.** Stored data is treated as untrusted input.
6. **Repository interface** keeps stores storage-agnostic and tests fast (in-memory).
