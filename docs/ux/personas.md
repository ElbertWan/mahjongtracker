# User Personas — Hong Kong Mahjong Scoring App

Canonical source files (Gen-e2 format, edit these first): `01-discover/02-personas/`
- `02-winnie-cheung.gen-e2.persona`
- `03-marcus-wong.gen-e2.persona`
- `04-uncle-fai.gen-e2.persona`
- `05-sophia-tsang.gen-e2.persona`
- `06-jay-lam.gen-e2.persona`
- `07-mei-lim.gen-e2.persona`
- `08-tommy-chan.gen-e2.persona`

> **Evidence note:** No primary user interviews have been conducted for this product yet. Every item below is tagged `(assumption)` — built from the product brief plus general domain knowledge of Hong Kong Mahjong conventions. Recommend validating with 3-5 real players (a mix of hosts, casual players, and older/traditional players) before locking UI decisions, especially around onboarding and scoring-dispute handling.

---

## 1. Winnie Cheung — The Host / Scorekeeper (Primary)

**34-42 · Hong Kong · Marketing Manager · Tech comfort: High**

Organizes family/friend mahjong sessions 2-4 times a month, more often around festivals. Defaults into the scorekeeper role.

- **Goals:** Keep the game flowing without disputes; avoid faan-count/settlement arguments; fast setup without re-explaining house rules; keep an accurate record across a session.
- **Pain points:** Manual faan calculation is error-prone; paper tallies get messy over long sessions; end-of-night settlement math is slow and often re-checked; no easy record between sessions.
- **Current practices:** Pen/paper tally, phone calculator for settlement, WhatsApp/WeChat message as an informal record.
- **Quote:** *"By the third round nobody can remember who owes what — I just want the app to tell us the answer."*
- **Design implication:** She's the primary user of setup, hand-recording, and settlement flows — design the core loop around her first.

## 2. Marcus Wong — Casual Social Player (Secondary)

**26-32 · Hong Kong · Junior professional · Tech comfort: Medium**

Plays once or twice a month with friends. Doesn't fully understand faan-counting rules and defers to whoever is hosting.

- **Goals:** Enjoy a relaxed game without worrying about scoring math; trust the settlement is correct; join a game without needing to learn scoring rules in depth.
- **Pain points:** Doesn't understand faan rules well; feels put on the spot when asked to help tally; paper score sheets are hard to follow mid-game.
- **Quote:** *"I just want to play — someone else can worry about counting the faan."*
- **Design implication:** Adoption depends on the app being simple enough that a low-domain-expertise player could pick it up and record hands without training.

## 3. Uncle Fai (Fai Sook) — Traditionalist Elder Player (Stakeholder)

**58-70 · Hong Kong · Retired · Tech comfort: Low**

Plays weekly with a consistent peer group. Doesn't operate the app himself, but as the most senior/respected player, strongly influences whether the group adopts it at all.

- **Goals:** Keep the familiar pace and ritual of the game; be confident scoring follows the "proper" traditional rules he knows.
- **Pain points:** Distrusts phones at the table; struggles with small touch targets; worried a digital tool gets the traditional rules wrong; doesn't want to be taught new software.
- **Quote:** *"If it's faster than counting in my head, fine. But don't make me learn something new to play a game I've played for 40 years."*
- **Design implication:** The app must work invisibly for players like him — the host operates it; he never has to touch the screen. This is a gatekeeper persona, not a hands-on user.

## 4. Sophia Tsang — Competitive Club Player (Secondary)

**45-52 · Hong Kong · Senior administrator · Tech comfort: Medium**

Plays weekly in an organized mahjong association, often against the same rotating opponents. Takes rules seriously and expects consistent, correct faan enforcement.

- **Goals:** Accurate, consistent faan scoring to the association's ruleset; track her own performance across many sessions and opponents; an authoritative reference to settle disputes.
- **Pain points:** Inconsistent rule enforcement across scorekeepers; no long-term record of her results; disputes decided by whoever argues loudest; casual tools don't cover the full HK rule set.
- **Quote:** *"If we can't agree on the faan, it's not a real game — I want one ruling everyone at the table trusts."*
- **Design implication:** Drives demand for a configurable, authoritative faan engine and cross-session performance history. Distinct from Winnie (casual home host): her core need is rigour and tracking, not just session flow.

## 5. Jay Lam — Data-Driven Enthusiast (Secondary)

**28-35 · Hong Kong · Software engineer / quant · Tech comfort: High**

Software/finance background; treats mahjong as a dataset. Plays with a consistent friend group, so head-to-head history is meaningful.

- **Goals:** See win-rate and net-position trends over time; analyze which faan patterns he wins on; track head-to-head records; drill into or export raw hand data.
- **Pain points:** No tool captures structured, queryable hand history; paper sheets can't answer his questions; existing apps stop at settlement and discard the data.
- **Quote:** *"The game's fun, but honestly I want to know my win rate and exactly which hands are carrying me."*
- **Design implication:** Statistics and history — not scoring speed — are his primary value driver. Natural champion for stats, head-to-head, and export features; justifies capturing rich per-hand data.

## 6. Mei Lim — Diaspora Reconnector (Secondary)

**22-28 · Overseas HK diaspora (visits HK) · Early-career / postgrad · Tech comfort: High**

Born and raised overseas; plays to connect with her heritage during family visits and with a mixed friend group. Fuzzy on HK-specific faan rules and actively wants to learn.

- **Goals:** Learn the correct HK faan rules; keep up in family games without constantly asking; understand *why* a hand scored, not just the number; feel connected to her roots.
- **Pain points:** Confused about HK vs. other regional variants; embarrassed to slow down family games; tutorials cover the wrong variant; Chinese-only terminology and rules.
- **Quote:** *"I love playing with my family — I just wish I actually understood how the faan works instead of nodding along."*
- **Design implication:** Justifies explanatory/educational features — "why did this score?", rule glossaries, bilingual terminology. Distinct from Marcus (content to defer): she actively wants to learn, driven by cultural reconnection.

## 7. Tommy Chan (Ah Gor) — Community Mahjong Club Regular (Secondary)

**55-65 · Hong Kong · Semi-retired · Tech comfort: Medium**

Plays several times a week at a dedicated parlour / community club as part of a rotating player pool. Open to efficiency gains but attached to the club's specific house rules.

- **Goals:** Keep games moving briskly; settle quickly and correctly as players rotate; have the club's exact house rules respected; preserve the social rhythm of the room.
- **Pain points:** Constant rotation makes "who owes whom" messy; generic apps don't match house rules; repeated settlement math slows the room; fears a tool that feels impersonal.
- **Quote:** *"Speed it up if you can — but the app has to play by our house rules, not somebody else's."*
- **Design implication:** Justifies configurable house rules plus multi-player / rotating-roster settlement. Distinct from Uncle Fai (low-tech gatekeeper who never touches the app): Tommy is medium-tech and would operate it himself if it respects his club's rules.

---

## Cross-persona takeaway

The single biggest shared pain point across the original three personas is **settlement math** ("who owes whom") — it's the most error-prone, most disputed, and most anxiety-inducing moment in the current (non-digital) experience. This remains the highest-leverage opportunity for the app (see the journey map's emotional low point at the "Settling Up" stage).

The four newer personas broaden the demand beyond settlement into three additional themes: **rule accuracy & configurable house rules** (Sophia, Tommy), **history & statistics** (Jay, Sophia), and **learning / rule explanation** (Mei). Together they justify a configurable, authoritative faan engine, cross-session history, and educational "why did this score?" affordances — while confirming that fast, correct settlement stays the core loop.
