# Journey Map — Hong Kong Mahjong Scoring Session (Host Journey)

Canonical source file (Gen-e2 format, edit this first): `01-discover/03-journeys/01-mahjong-scoring-session.gen-e2.jm`

Persona: **Winnie Cheung — The Host / Scorekeeper (Primary)** (see `docs/ux/personas.md`)

> **Evidence note:** This is a current-state (pre-app / manual-scoring) journey built from the product brief and domain knowledge — all items are `(assumption)`, not yet validated by user research. It's intended to surface where the app has the most leverage, not to describe confirmed user behaviour.

## Emotional arc

| Stage | Deciding to Play | Setting Up the Game | Playing & Recording Hands | Settling Up | After the Session |
|---|---|---|---|---|---|
| **Emotion score (1-10)** | 8 | 6 | 4 | **2 (low point)** | 7 |
| Feeling | Excited anticipation | Mild friction agreeing stakes/rules | Engaged but tense during disputes | Slow, error-prone, anxious math in front of everyone | Relief once settled |

**Key inflection point:** the steady decline from "Deciding to Play" (8) down to **"Settling Up" (2)** — the lowest point in the whole journey — driven by manual, disputable settlement math. Recovery to 7 "After the Session" only happens once money has actually changed hands correctly.

## Stage-by-stage detail

### 1. Deciding to Play
- **Actions:** Messages the group to confirm 4 players and a time; picks a venue (usually home).
- **Pain points:** Coordinating 4 schedules can take several rounds of messages.
- **Opportunities:** Quick-start / recent-players shortcut to speed up planning the next session.

### 2. Setting Up the Game
- **Actions:** Confirms players, agrees rate per faan and minimum faan to win; prepares a scoring surface; re-explains house rules to casual players.
- **Pain points:** Re-explaining house rules every session; no consistent record of agreed rules once paper is lost.
- **Opportunities:** Save house rules as a reusable default so setup takes seconds; simple guided player/rule entry.

### 3. Playing & Recording Hands
- **Actions:** Calls out winner, win type, and faan count each hand; writes down/updates the running score; tracks banker rotation.
- **Pain points:** Manual faan calculation is error-prone with combined hand patterns; paper tallies get messy over a long session.
- **Opportunities:** Guided faan/hand entry that auto-calculates the score; live round log visible to the table to build shared trust.

### 4. Settling Up *(lowest emotional point)*
- **Actions:** Totals each player's net score; works out who pays whom; collects cash or settles via PayMe/FPS.
- **Pain points:** Mental math for net settlement is slow and often re-checked or disputed; disagreements can sour the end of the night.
- **Opportunities:** One-tap settlement view showing exactly who owes whom — removes manual math entirely. **Highest-leverage feature for the app.**

### 5. After the Session
- **Actions:** Packs up; keeps or discards the paper sheet; sometimes photographs the final tally for the group chat.
- **Pain points:** No easy way to look back at past sessions — paper sheets are lost or thrown away.
- **Opportunities:** Export game data (JSON/CSV) so sessions are preserved and shareable.

## Design priority signal

The journey confirms the app's core flows (record hands → settlement view → export) map directly onto the two biggest pain clusters: **in-game scoring accuracy** and **end-of-night settlement**. Settlement, in particular, should be the most polished, most reassuring moment in the product — it's where trust is won or lost.
