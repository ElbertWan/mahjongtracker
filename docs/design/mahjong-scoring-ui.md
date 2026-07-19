# HK Mahjong Scoring App — UI/UX Design Spec

**Stack:** Next.js 14, React 18, MobX, no Tailwind, plain CSS modules or CSS custom properties  
**Target:** Mobile portrait (375–430px wide), forced dark theme, PWA fullscreen  
**Design direction:** Dense, dark, high-contrast — a tool for speed, not a landing page.

---

## Design Principles

**Scene sentence:** Four friends in a dim apartment at a mahjong table. One person picks up the phone between hands with possibly damp fingers, enters the result in ~5 taps, and puts the phone back down.

Speed and correctness are the product. Every pixel exists to serve that constraint.

---

## Design Tokens

Add these to a `tokens.css` file imported in `layout.tsx`:

```css
:root {
  /* Backgrounds */
  --bg-base:      oklch(0.12 0.012 65);   /* near-black, warm tint */
  --bg-surface:   oklch(0.18 0.012 65);   /* card surface */
  --bg-elevated:  oklch(0.24 0.015 65);   /* raised surface, inputs */
  --bg-overlay:   oklch(0.10 0.01 65 / 0.85); /* modal backdrop */

  /* Text */
  --text-primary:   oklch(0.95 0.010 70);
  --text-secondary: oklch(0.62 0.012 70);
  --text-disabled:  oklch(0.38 0.008 70);

  /* Accent — warm gold */
  --accent:         oklch(0.78 0.155 72);
  --accent-dim:     oklch(0.28 0.055 72);
  --accent-text:    oklch(0.15 0.010 65);

  /* Semantic: outcome */
  --positive:       oklch(0.72 0.175 145);
  --positive-dim:   oklch(0.22 0.060 145);
  --negative:       oklch(0.65 0.200 22);
  --negative-dim:   oklch(0.22 0.065 22);

  /* Player identity colors (same lightness/chroma, 4 hues) */
  --player-1:       oklch(0.72 0.170 222);  /* blue */
  --player-2:       oklch(0.72 0.170 32);   /* coral */
  --player-3:       oklch(0.72 0.170 145);  /* green */
  --player-4:       oklch(0.72 0.170 308);  /* violet */

  /* Structural */
  --border:         oklch(0.30 0.010 65);
  --border-subtle:  oklch(0.22 0.008 65);
  --radius-sm:   8px;
  --radius-md:   12px;
  --radius-lg:   20px;
  --radius-xl:   28px;

  /* Tap targets */
  --tap-min:     44px;

  /* Safe area */
  --safe-top:    env(safe-area-inset-top, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);

  /* Z-index scale */
  --z-sticky:    10;
  --z-overlay:   20;
  --z-modal:     30;
  --z-toast:     40;
}

html {
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  background: var(--bg-base);
  color: var(--text-primary);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 16px;
}

body {
  background: var(--bg-base);
  min-height: 100dvh;
  color-scheme: dark;
}
```

---

## Thumb-Zone Map

```
┌──────────────────────┐  ← top of phone
│  HARD REACH ZONE     │  ← avoid interactive elements here
│  (top ~25% screen)   │
├──────────────────────┤
│                      │
│  COMFORTABLE REACH   │  ← secondary actions, labels, confirmations
│  (middle 40%)        │
│                      │
├──────────────────────┤
│                      │
│  EASY REACH ZONE     │  ← ALL primary actions go here
│  (bottom ~35%)       │
└──────────────────────┘
└── safe-area-inset-bottom
```

**Rule:** Every step's primary action button lives in the bottom easy-reach zone.
The top bar (persistent standings) is display-only — no tapping required.

---

## Screen 1: Game Setup

### Purpose
Enter 4 player names, assign seat winds, set rate/faan rules. Should feel like ~30 seconds, not a form.

### Layout (portrait 375px)

```
┌────────────────────────────────┐  ← --safe-top padding
│  ← back   New Game             │  32px header, --bg-base
├────────────────────────────────┤
│  Players                       │  section label 12px uppercase
│ ┌──────────────────────────┐   │
│ │ [E]  East ____________   │   │  Player row
│ │ [S]  South ___________   │   │
│ │ [W]  West ____________   │   │
│ │ [N]  North ___________   │   │
│ └──────────────────────────┘   │
│                                │
│  Game Rules                    │  section label
│ ┌──────────────────────────┐   │
│ │  Rate (¢/pt)   [$ 0.10]  │   │  stepper row
│ │  Min faan      [  3   ]  │   │  stepper row
│ │  Discard rule  [Any ▸] ◯ │   │  toggle
│ └──────────────────────────┘   │
│                                │
│ ┌──────────────────────────┐   │
│ │     Start Game →         │   │  Primary CTA, full-width 56px
│ └──────────────────────────┘   │
└────────────────────────────────┘
   ↑ --safe-bottom padding
```

### Player Row Component

```
┌──────────────────────────────────────────┐  h: 64px
│  ┌──────┐  ┌───────────────────────────┐ │
│  │  E   │  │  Alex (placeholder: name) │ │
│  │ 44px │  │  text input               │ │
│  └──────┘  └───────────────────────────┘ │
└──────────────────────────────────────────┘
```

- Wind badge: 44×44px tappable pill, cycles E → S → W → N → E on tap
  - Background: --accent-dim when assigned, --bg-elevated when empty
  - Text: --accent, 18px bold
  - Enforces uniqueness: skips to next unassigned wind
- Name input: full remaining width, 48px height, --bg-elevated background
  - Placeholder: "East player", "South player", etc.
  - Font: 18px, --text-primary
  - enterKeyHint="next" to advance to next field
- Rows separated by 1px --border-subtle divider
- Row background: --bg-surface

### Rules Section

**Stepper row** (Rate, Min faan):
```
┌────────────────────────────────────────────┐  h: 56px
│  Rate (¢/pt)           ← [ 0.10 ] →       │
└────────────────────────────────────────────┘
```
- Label left: 16px --text-primary
- Stepper right: `[−]` `[value]` `[+]`, each button 44×44px
- Rate options: 0.10, 0.20, 0.50, 1.00 (cycles)
- Min faan options: 1, 2, 3 (default 3)
- Value display: 40px wide, centered, --accent color, tabular-nums

**Discard rule toggle:**
```
┌────────────────────────────────────────────┐  h: 56px
│  Any discard wins        ● ——○  Self-only  │
└────────────────────────────────────────────┘
```
- Toggle: 52×28px pill, --accent when on
- Default: Any discard wins

### Start Game CTA

- Full-width, h: 56px, background: --accent
- Text: "Start Game →", 18px semibold, --accent-text
- radius: --radius-lg
- Active state: `scale(0.97)`, 120ms ease-out
- Disabled (no names): opacity 0.4, pointer-events: none

### Accessibility

- `<form>` wrapping all inputs, onSubmit = start game
- Wind badges: `role="button"` + `aria-label="East seat, tap to change"` (updates dynamically)
- All labels are real `<label>` elements linked via htmlFor
- Stepper buttons: `aria-label="Increase rate"` / `"Decrease rate"`

---

## Screen 2: Record Hand ⭐ (Most Important)

### Flow Overview

5 discrete steps in a **bottom-sheet wizard**. The sheet grows from the bottom.
The **live delta card** (top ~45%) is always visible and fills in as user progresses.

Steps: `1. Pick winner` → `2. Pick win type` → `3. Pick discarder (conditional)` → `4. Enter faan` → `5. Confirm`

### Full Layout

```
┌────────────────────────────────┐  ← status bar
│  Hand #7   East Round 2     ⋮ │  28px top bar
├────────────────────────────────┤
│                                │
│   ┌────────────────────────┐   │  ← LIVE DELTA CARD (top ~45%)
│   │  Delta Preview         │   │    fills in as steps complete
│   │ ┌──────────┬─────────┐ │   │
│   │ │ Alex  E  │ Bob   S │ │   │
│   │ │ +$4.50   │ −$1.50  │ │   │
│   │ ├──────────┼─────────┤ │   │
│   │ │ Carol W  │ Dave  N │ │   │
│   │ │ −$1.50   │ −$1.50  │ │   │
│   │ └──────────┴─────────┘ │   │
│   └────────────────────────┘   │
│                                │
├────────────────────────────────┤  ← step wizard (bottom ~55%)
│  Step indicator: ● ● ○ ○ ○    │  5 dots, 8px, --accent = current
│                                │
│  Step content (changes)        │
│                                │
│  [Primary Action Button]       │  always bottom, 56px height
└────────────────────────────────┘
   ↑ --safe-bottom
```

### Live Delta Card

- Background: --bg-surface, radius: --radius-lg
- 2×2 grid of player cells, equal size
- Each cell:
  - Player name: 14px semibold, player identity color
  - Wind badge: 18px, --text-secondary
  - Delta amount: 28px tabular-nums bold
    - Before winner selected: `—` in --text-disabled
    - Positive: --positive, Negative: --negative, Zero: --text-secondary
- Winner cell: `outline: 2px solid var(--accent)`
- Number changes: 150ms crossfade (opacity 0→1)

**Delta calculation notes:**
- Self-draw: all 3 non-winners pay. Dealer pays double base; non-dealer each pays base.
- Discard: discarder pays all to winner (strict HK mode) or discarder pays all (any-discard mode).
- Dollar delta = faan_value × rate × multiplier

### Step 1: Pick Winner

```
┌─────────────────────────────────┐
│  "Who won?"                     │  20px semibold
│                                 │
│  ┌──────────────┬─────────────┐ │
│  │  Alex        │  Bob        │ │  2×2 grid, each cell 80px min height
│  │  E · $12.50  │  S · −$4   │ │
│  ├──────────────┼─────────────┤ │
│  │  Carol       │  Dave       │ │
│  │  W · $0      │  N · −$8.50 │ │
│  └──────────────┴─────────────┘ │
└─────────────────────────────────┘
```

- Each tile: full-width ÷ 2, min 80px height
- Default bg: --bg-elevated. Selected: --accent-dim + 3px left border in player color
- Name: 18px semibold, player identity color
- Running score: 14px --text-secondary, tabular-nums
- Tap auto-advances to Step 2 (80ms confirmation delay)

### Step 2: Pick Win Type

```
┌─────────────────────────────────┐
│  "How did Alex win?"            │  winner name in --accent
│                                 │
│  ┌──────────────────────────┐   │
│  │  ✋ Self-draw  (自摸)     │   │  56px height
│  │     All three pay        │   │
│  ├──────────────────────────┤   │
│  │  ↓  Discard   (食糊)     │   │  56px height
│  │     One player pays      │   │
│  └──────────────────────────┘   │
└─────────────────────────────────┘
```

- Two large tap targets, 56px height each
- Selected: --accent-dim bg + checkmark right-aligned
- Auto-advance: Self-draw → Step 4; Discard → Step 3

### Step 3: Pick Discarder (conditional — discard wins only)

```
┌─────────────────────────────────┐
│  "Who discarded?"               │
│                                 │
│  ┌──────────┬──────────────┐    │
│  │  Bob  S  │  Carol  W   │    │  3 remaining players (winner excluded)
│  ├──────────┼──────────────┤    │
│  │  Dave  N │              │    │
│  └──────────┴──────────────┘    │
└─────────────────────────────────┘
```

- Same grid style, winner excluded
- Auto-advances on tap

### Step 4: Enter Faan

```
┌─────────────────────────────────┐
│  "How many faan?"               │
│                                 │
│  ┌───────────────────────────┐  │
│  │            7              │  │  96px tall display, --accent color
│  └───────────────────────────┘  │
│                                 │
│  ┌───┬───┬───┬───┬───┬───┬───┐ │
│  │ 3 │ 4 │ 5 │ 6 │ 7 │ 8 │13│ │  quick presets, 44px height
│  └───┴───┴───┴───┴───┴───┴───┘ │
│                                 │
│  ┌──────────┬──────────────┐    │
│  │   −      │      +       │    │  64px height each
│  └──────────┴──────────────┘    │
│                                 │
│  Limit: 13 faan max. 3 min.     │  14px --text-secondary
│                                 │
│  ┌──────────────────────────┐   │
│  │       Next →             │   │  56px, full-width, --accent
│  └──────────────────────────┘   │
└─────────────────────────────────┘
```

- Faan display: 96px bold tabular-nums, --accent
- Preset chips: 3,4,5,6,7,8,13 — 44px height each. Selected: --accent bg, --accent-text
- +/− buttons: 64px height, 32px font. Long-press + fast-increments (50ms after 300ms hold)
- Min/max enforced visually (disable − at min, + at max)

### Step 5: Confirm

```
┌─────────────────────────────────┐
│  [completed live delta card]    │  all 4 deltas showing
│                                 │
│  "Alex wins 7 faan (self-draw)" │  16px --text-secondary
│  "Alex collects $4.50"          │  18px --text-primary
│                                 │
│  ┌──────────────────────────┐   │
│  │    ✓  Confirm Hand       │   │  56px, --accent bg
│  └──────────────────────────┘   │
│  ┌──────────────────────────┐   │
│  │    ← Edit                │   │  40px, ghost style --text-secondary
│  └──────────────────────────┘   │
└─────────────────────────────────┘
```

- Confirm: 56px full-width --accent, "✓ Confirm Hand"
- Active: scale(0.97), 120ms ease-out
- Edit: goes back to Step 1, restores all state
- On confirm: 100ms green flash on button → navigate to Standings

### Step Wizard Container

```css
.wizard {
  position: fixed;
  bottom: 0;
  left: 0; right: 0;
  background: var(--bg-surface);
  border-radius: var(--radius-xl) var(--radius-xl) 0 0;
  padding: 20px 16px calc(16px + var(--safe-bottom));
  transition-property: min-height;
  transition-duration: 200ms;
  transition-timing-function: ease-out;
}
```

- Step transitions: opacity 0→1 + translateY(8px→0), 150ms ease-out

### Record Hand Accessibility

- Each step: `role="group"` + `aria-labelledby` on step question
- Auto-advance announces next step via `aria-live="polite"`
- Player selection: `role="radio"` within `role="radiogroup"`
- Confirm: `aria-label="Confirm hand: Alex wins 7 faan self-draw, Alex +$4.50, Bob -$1.50, Carol -$1.50, Dave -$1.50"`

---

## Screen 3: Standings (Persistent Game View)

```
┌────────────────────────────────┐  ← --safe-top
│ ← back  Hand #7 · East Rd 2  ⚙│  32px header
├────────────────────────────────┤
│                                │
│  ┌──────────────────────────┐  │
│  │ 🥇 Alex     E  +$24.00   │  │  72px rows, sorted by score
│  ├──────────────────────────┤  │
│  │     Bob     S   +$4.50   │  │
│  ├──────────────────────────┤  │
│  │     Carol   W   −$8.00   │  │
│  ├──────────────────────────┤  │
│  │ 💀 Dave     N  −$20.50   │  │
│  └──────────────────────────┘  │
│                                │
│  ← Round log                   │  16px text link
│                                │
│                                │
│  ┌──────────────────────────┐  │
│  │  ●  Record Hand          │  │  56px, --accent, bottom
│  └──────────────────────────┘  │
│  ┌──────────────────────────┐  │
│  │  End Game                │  │  48px, --bg-elevated
│  └──────────────────────────┘  │
└────────────────────────────────┘
   ↑ --safe-bottom
```

### Player Row (Standings)

```
┌────────────────────────────────────────────────────────┐  h: 72px
│  [rank] [name]          [wind] [dealer★]  [$amount]    │
└────────────────────────────────────────────────────────┘
```

- Height: 72px
- Rank: 🥇/🥈/🥉/💀 — 24px left
- Name: 20px semibold, player identity color
- Wind badge: 16px pill, --bg-elevated
- Dealer star: ★ in --accent when current dealer
- Amount: **32px tabular-nums bold**, right-aligned
  - Positive: --positive, Negative: --negative, Zero: --text-secondary
- Amounts animate with 150ms crossfade after each hand
- Sorted by score descending; reorder with 200ms smooth transition
- Rows are display-only (no tap action)

### CTAs

- "Record Hand": full-width 56px --accent, `position: sticky; bottom: calc(80px + var(--safe-bottom))`
- "End Game": full-width 48px --bg-elevated → confirmation sheet ("End game? [Cancel] [End Game]")

---

## Screen 4: Round Log

```
┌────────────────────────────────┐  ← --safe-top
│ ←  Round Log                   │  32px header
├────────────────────────────────┤
│ ┌──────────────────────────────┐│
│ │ #7  E2  Alex   ✋ 7f  +$4.50 ││
│ │          Bob      −$1.50    ││
│ │          Carol    −$1.50    ││
│ │          Dave     −$1.50    ││
│ ├──────────────────────────────┤│
│ │ #6  E2  Bob    ↓ 5f  +$3.00 ││
│ │  (discard: Carol)           ││
│ │          Alex     −$3.00    ││
│ │          Carol     $0.00    ││
│ │          Dave      $0.00    ││
│ └──────────────────────────────┘│
└────────────────────────────────┘
```

### Hand Row Component

Card per hand (--bg-surface, --radius-md, 12px padding, 8px gap):

- Line 1: hand number, round, winner + win-type icon + faan count
- Lines 2+: 3 loser delta chips (40px height, negative red, tabular-nums)
- Win type icons: ✋ self-draw, ↓ discard (provide 16×16 SVGs in `public/icons/`)

**Edit/Delete:** Tap row → bottom sheet with Edit / Delete options.
- Edit: opens pre-filled Record Hand wizard
- Delete: 2-tap confirm ("Delete hand?" → "Confirm delete?" in red). Never single-tap delete.

### Accessibility

- Each card: `role="article"`, `aria-label="Hand 7, East round 2: Alex won 7 faan self-draw. Alex +$4.50, Bob −$1.50, Carol −$1.50, Dave −$1.50"`
- Edit/delete always reachable via tap (no swipe-only affordances)

---

## Screen 5: Settlement

```
┌────────────────────────────────┐  ← --safe-top
│          Game Over             │  24px centered --text-secondary
│     ⬡  Session Complete  ⬡    │  decorative --accent line
├────────────────────────────────┤
│                                │
│     Alex     +$24.00           │  Final totals (sorted winner→loser)
│     Bob       +$4.50           │  18px names, 28px amounts
│     Carol     −$8.00           │
│     Dave     −$20.50           │
│                                │
│  ──────────────────────────── │
│                                │
│  SETTLE UP                     │  12px uppercase --text-secondary
│                                │
│  ┌──────────────────────────┐  │
│  │  Dave → Alex    $20.00   │  │  52px height transfer rows
│  │  Carol → Alex   $4.00    │  │
│  │  Carol → Bob    $4.00    │  │
│  └──────────────────────────┘  │
│                                │
│  ┌──────────────────────────┐  │
│  │  📋 Copy Summary         │  │  48px, --bg-elevated
│  └──────────────────────────┘  │
│  ┌──────────────────────────┐  │
│  │  ↺  New Game             │  │  56px, --accent
│  └──────────────────────────┘  │
└────────────────────────────────┘
   ↑ --safe-bottom
```

### Final Totals

- 4 rows, 48px height each
- Name: 18px, player identity color
- Amount: 28px tabular-nums bold, --positive or --negative
- Sorted: positive first descending, negative descending

### Transfer Row

```
┌──────────────────────────────────────────────────────┐  h: 52px
│  [Dave dot]  Dave  →  Alex  [Alex dot]  $20.00       │
└──────────────────────────────────────────────────────┘
```

- Identity dots: 12px circles in player colors
- Amount: 22px tabular-nums --text-primary
- Background: --bg-surface, --radius-md

**Minimum-transfer algorithm:** Build balance list, greedily match highest creditor with highest debtor until settled.

### Copy Summary

Copies to clipboard:
```
HK Mahjong — [date]
7 hands played

Results:
Alex  +$24.00  🥇
Bob    +$4.50
Carol  −$8.00
Dave  −$20.50

Settle up:
Dave → Alex: $20.00
Carol → Alex: $4.00
Carol → Bob: $4.00
```

- On copy: button text changes to "✓ Copied!" for 2s then reverts
- `aria-live="polite"` announces "Summary copied to clipboard"

---

## Component Library (shared primitives)

### `<PlayerChip name wind amount>`
Player identity color + wind badge + tabular amount.

### `<WindBadge wind size>`
16–24px pill, --bg-elevated bg, player color text. `size: "sm" | "md" | "lg"`.

### `<DeltaAmount value>`
```tsx
<DeltaAmount value={4.50} />   // +$4.50 in --positive
<DeltaAmount value={-1.50} />  // −$1.50 in --negative
<DeltaAmount value={0} />      // — in --text-disabled
```
tabular-nums, sign-prefix, dollar format.

### `<BottomSheetWizard steps activeStep>`
Fixed position, rounded top, safe-area padding, step transition management.

### `<PrimaryButton disabled loading onClick>`
56px height, full-width, --accent. Loading spinner state. Active scale animation.

---

## Motion Spec

```css
@keyframes enter-up {
  from { opacity: 0; transform: translateY(12px); }
  to   { opacity: 1; transform: translateY(0); }
}

@keyframes exit-fade {
  from { opacity: 1; }
  to   { opacity: 0; }
}

.step-enter { animation: enter-up 180ms ease-out both; }
.step-exit  { animation: exit-fade 120ms ease-out both; }
.delta-change { animation: enter-up 150ms ease-out both; }

.btn-primary:active {
  transform: scale(0.97);
  transition-property: transform;
  transition-duration: 120ms;
  transition-timing-function: ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .step-enter, .step-exit, .delta-change { animation: none; }
  .btn-primary:active { transform: none; }
}
```

---

## Contrast Audit

| Element | Ratio | Pass |
|---|---|---|
| Body text (0.95 on 0.12) | ~18:1 | ✅ AAA |
| Muted text (0.62 on 0.12) | ~5.8:1 | ✅ AA |
| Gold accent on dark | ~7.2:1 | ✅ AAA |
| Dark text on gold | ~6.8:1 | ✅ AAA |
| Positive green on dark | ~5.4:1 | ✅ AA |
| Negative red on dark | ~4.8:1 | ✅ AA |
| All 4 player identity colors on surface | ~4.5:1 | ✅ AA |

---

## Tap Target Audit

| Element | Size | Meets 44pt? |
|---|---|---|
| Player selection tiles | full-width ÷ 2 × 80px | ✅ |
| Win type buttons | full-width × 56px | ✅ |
| Faan presets | distributed × 44px | ✅ |
| +/− faan buttons | full-width ÷ 2 × 64px | ✅ |
| Confirm button | full-width × 56px | ✅ |
| Wind badge (setup) | 44×44px | ✅ |
| Stepper +/− | 44×44px | ✅ |
| Delete (confirm phase) | full-width × 48px | ✅ |

---

## Route Structure

```
/                    → redirect to /setup or /game if active game
/setup               → Screen 1: Game Setup
/game                → Screen 3: Standings (resting state)
/game/record         → Screen 2: Record Hand (bottom sheet overlay on /game)
/game/log            → Screen 4: Round Log
/game/settle         → Screen 5: Settlement
```

- Record hand as **overlay on `/game`** — standings visible behind sheet
- Persist game state in MobX store + localStorage (PWA offline)

---

## Copy

**Setup:** "New Game", "Start Game →", "East player" / "South player" / "West player" / "North player", "Rate (¢/pt)", "Min faan", "Any discard wins", "Self discard only"

**Record Hand:** "Who won?", "How did [Name] win?", "Who discarded?", "How many faan?", "Confirm hand"

**Win types:** "Self-draw (自摸) — all three pay", "Discard (食糊) — discarder pays"

**Standings:** "Record Hand", "End Game", "Round Log →"

**Log:** "Round Log", "Edit", "Confirm delete?", "Delete hand"

**Settlement:** "Game Over", "Settle up", "Copy Summary", "New Game"

**Errors:**
- "Need at least 1 player name to start"
- "Select a winner to continue"
- "Minimum 3 faan" (inline on faan input)
