# UX.md — Les 12 Coups de Ganesh

> UX and visual design guide for the game. Player-facing UI copy is **French**.
> This document is in English (engineering-facing) except where it specifies French UI text.

## 1. Product feeling

**Tone:** festive, bright, and high-energy — like a daytime TV game show studio, but clean and modern.
**Not:** cluttered, dark, neon-casino, gloomy, or childish.

The experience should feel like a colorful TV studio set hosted by a benevolent Ganesh mascot.
The player should always know: *where they are*, *whose turn it is*, *what happens if they fail*,
and *how close they are to winning*.

## 2. Visual direction (TV set inspiration: TF1 "Les 12 Coups de Midi" — 2025/2026 set era)

### 2.1 Global studio atmosphere & palette

- **Lighting:** high-key daytime TV studio feel — clean light/cool-white studio walls, soft radial
  spotlights, subtle lens-flare/rim glow, zero gloomy dark-mode clutter.
- **Primary colors:** electric cobalt/royal blue, warm gold/amber (midday sun & prize accents),
  crisp white cards, coral/magenta highlights.
- **Status badges (high contrast):** Green (safe/active), Orange (1st mistake / warning),
  Red (danger / duel trigger). Never rely on color alone (always pair with text label/icon).

Suggested tokens:

| Token | Value | Use |
|---|---|---|
| `--bg` | `#F6FAFF` | Page background (cool studio white) |
| `--bg-alt` | `#EDF4FF` | Panels / soft surfaces |
| `--ink` | `#1F2A44` | Primary text |
| `--muted` | `#5E6C84` | Secondary text |
| `--studio-blue` | `#1A5FD6` | Primary brand / studio blue |
| `--studio-blue-deep` | `#0E3F9F` | Deep LED wall blue |
| `--studio-cobalt` | `#2B7BFF` | Electric highlight |
| `--gold` | `#F6C453` | Prize / sun / winner accent |
| `--gold-deep` | `#D98C12` | Gold shadow |
| `--saffron` | `#F4A623` | Ganesh brand accent |
| `--teal` | `#1FA4A9` | Secondary accent / info |
| `--coral` | `#E85D4A` | Danger / wrong / RED |
| `--magenta` | `#D95FA8` | Highlight accent (sparingly) |
| `--green` | `#35B66B` | GREEN status / correct |
| `--orange` | `#F59E0B` | ORANGE status |
| `--card` | `#FFFFFF` | Card surface |
| `--shadow` | `0 10px 28px rgba(14, 40, 90, 0.12)` | Soft studio depth |

Rules:
- Keep large areas light. Use saturated blue/gold for stage framing, status, and key highlights.
- Maintain WCAG AA contrast for text.
- Decorative rays/glows must stay subtle and never reduce readability.

### 2.2 Typography

- Headings: rounded, friendly display font (**"Baloo 2"** / **"Nunito"**).
- Body/UI: **"Nunito"** (clean, readable).
- Numbers/timers/cash tiers: bold geometric display numerals with
  `font-variant-numeric: tabular-nums` for stable layout.
- Hierarchy: big question text, medium answer labels, small meta/category labels.

### 2.3 Layout & spacing

- Max content width: 1180px, centered.
- Generous padding (16–24px mobile, 24–40px desktop).
- Card radius: 16–20px for cards, 12–14px for buttons/tiles.
- Use a soft studio backdrop: cool-white base + cobalt radial spotlights + subtle geometric rays.

## 3. Branding

- **Game title:** `Les 12 Coups de Ganesh`
- **Subtitle/tagline:** `Le quiz où la sagesse a plusieurs trompes !`
- **Logo treatment:** wordmark + small Ganesh icon. Flat/vector, no photo realism.
- **Tone of voice (FR):** warm, encouraging, lightly playful. Never mocking.

## 4. SVG Ganesh avatar guidelines

Each contestant is represented by a Ganesh avatar (SVG component). The human player gets a distinct
colorway so they are instantly recognizable.

### 4.1 Visual traits
- Simple, friendly, geometric shapes (circle/rounded forms).
- Recognizable Ganesh cues: elephant head, large ears, small crown/tilak, gentle trunk.
- 4 colorways (one per seat): saffron, teal, coral, plum.
- Human avatar gets a small "Vous" badge.

### 4.2 Avatar states (driven by component input)

| State | Visual | Used when |
|---|---|---|
| `idle` | Neutral smile, eyes open | Waiting |
| `thinking` | Eyes looking up, small "..." bubble | AI/human deciding |
| `celebrating` | Big smile, sparkle/confetti marks | Correct answer / win |
| `warning` | Worried brows, sweat drop | ORANGE/RED / timer low |
| `eliminated` | Desaturated, eyes closed | Eliminated |
| `winner` | Crown glow, confetti | Final winner |

Implementation notes:
- One `ganesh-avatar` component renders all states via inputs (`mood`, `color`, `label`).
- Animations are CSS-only (small transforms/opacity). No JS animation loops.
- Keep SVG accessible: `role="img"` + `<title>`.

## 5. Core visual zones (persistent spatial layout)

### Zone 1 — Central LED wall & stage backdrop (top / center)
- Wide curved LED-screen feel framing the round title, subtle geometric rays, and a central
  SVG Ganesh host emblem/avatar (idle, thinking, celebrating, warning states).
- Top-right or floating trophy/jackpot pill showing the target tier (10 000 / 30 000) and
  current round indicator.

### Zone 2 — Contestant podiums / totem strip (bottom or flanking)
- 4 modular studio podiums (1 human + 3 AI bots) with illuminated front trims reflecting
  `GREEN`, `ORANGE`, or `RED` state, elimination dimming, and compact score/streak tags.

### Zone 3 — Interactive question & action console (lower-center)
- Clean broadcast lower-third style card for the prompt, large tactile answer tiles, and a
  dedicated Duel/Coin-Flip overlay stage when triggered.

## 6. Screen-by-screen UX

### 6.1 Lobby (`/`)

**Goal:** start a game in one click.

Content:
- Title: `Les 12 Coups de Ganesh`
- Tagline: `Le quiz où la sagesse a plusieurs trompes !`
- Short rules teaser (3 bullets):
  - `4 joueurs, 1 seule place pour la finale.`
  - `Une erreur = avertissement. Deux erreurs = duel.`
  - `En finale : pile ou face, deux chronos, une victoire à partager.`
- Player name input (optional, default `Vous`).
- Primary button: `Jouer`
- Small footer: `Inspiré du format TV "Les 12 Coups de Midi" — hommage non officiel.`

### 6.2 Main game screen

Layout (desktop):
- Top bar / LED wall: round label + phase badge + jackpot/target pill.
- Players row: contestant podium cards (4 in round 1, 3 in round 2, 2 in final).
- Lower-center: question/action console.

Layout (mobile):
- Top: round label + jackpot pill.
- Players row as compact horizontal/grid cards.
- Question panel full width below.

Player card shows:
- Avatar + name
- Status pill: `VERT` / `ORANGE` / `ROUGE` / `ÉLIMINÉ`
- Pot (`0 €` style display)
- Active-turn highlight (glow/border) and illuminated trim by status

Status pill colors map to status tokens; also include text label.

### 6.3 Round 1 — Coup d'envoi (visible vs. masked choice)

Prompt area:
- Round title: `Coup d'envoi`
- Instruction: `Choisissez la bonne réponse : la visible… ou la masquée ?`
- Question text (large).

Answers (2 big side-by-side answer pods):
- Pod A (visible): bright, readable answer text.
- Pod B (masked): mysterious sealed card (frosted glass feel, lock/question mark SVG,
  shimmer on hover). Shows `Réponse masquée` and hint `Oser la réponse masquée ?`.

Feedback after answer:
- Correct: `Bonne réponse !` (green highlight)
- Wrong: `Mauvaise réponse…` (coral highlight) + show correct answer.
- Status escalation message:
  - to ORANGE: `Attention, {name} passe en orange.`
  - to RED: `{name} passe au rouge ! Place au duel.`

Mistake feedback flashes the active podium trim from Green -> Orange -> Red, then transitions
into the split-screen Duel spotlight when a duel is triggered.

### 6.4 Round 2 — Coup par coup (multi-choice)

Prompt area:
- Round title: `Coup par coup`
- Instruction: `Trouvez la bonne réponse parmi les propositions.`

Answers: grid of 4 modular LED tiles (2x2 on desktop, 1 column on small mobile) with clear
selected/correct/wrong states and a round-progress feel.
Same Orange/Red podium escalation and Duel spotlight overlay when a player hits Red.

### 6.5 Duel

Modal/panel takeover (clear focus, split-screen spotlight):
- Title: `DUEL`
- Text: `{challenger} est au rouge et choisit son adversaire !`
- If human is challenger: show selectable opponent cards with button `Défier`.
- If AI is challenger: short line `{challenger} défie {opponent}…` then reveal.
- Duel question shown to the challenged player only.
- Outcome copy:
  - Challenger eliminated: `{challenger} est éliminé(e) ! {opponent} reste en jeu.`
  - Opponent eliminated: `{opponent} se trompe ! {challenger} survit.`

### 6.6 Round 3 — Coin flip + dual timers (final)

Phase A — coin flip:
- Title: `La finale`
- Copy: `Pile ou face pour la cagnotte !`
- Coin animation (CSS 3D-like flip) landing on PILE (10 000 tier) or FACE (30 000 tier) with
  gold confetti/ray burst.
- Respect `prefers-reduced-motion` (skip to result).
- Result copy:
  - FACE: `Face ! Objectif : 30 000 €`
  - PILE: `Pile ! Objectif : 10 000 €`
- Button: `Lancer la finale`

Phase B — dual timers:
- Two large, symmetrical countdown clocks side by side (stacked on mobile).
- Each timer shows: avatar, name, seconds remaining, progress bar.
- Urgent pulse under 10s.
- Show a `RECOVERY LOCK` / "continuez" badge when a player must keep answering until a correct hit.
- Shared ladder in the middle: 4 paliers, current tier highlighted.
- Tier Ladder / Mystery Star backdrop: stepped milestone track leading to 10 000 or 30 000,
  paired with an optional decorative SVG mosaic grid (blue-tile reveal curtain feel) that
  uncovers subtly on milestones.
- Shared counter: `Bonnes réponses : X / 12`
- Contribution counter: `Vous : X — {bot} : Y` (both must reach 2).
- Active player's panel glows; inactive panel is dimmed.

Turn feedback:
- Correct: `Bonne réponse ! Le chrono s'arrête.`
- Wrong: `Mauvaise réponse ! Continuez, le chrono tourne…` (same player keeps answering)

End states:
- Human win: `Victoire ! Ganesh sourit à votre sagesse !` + prize tier reached.
- Human lose (timer 0): `Temps écoulé… La sagesse reviendra !`
- Bot win: `{bot} remporte la finale ! Bravo pour votre parcours.`

Primary end button: `Rejouer`

## 7. Motion

- Use short, purposeful motion (150–300ms). No constant animation.
- Allowed:
  - button hover lift (2px)
  - card enter fade/slide (200ms)
  - coin flip (700–1400ms, skippable via reduced motion)
  - timer bar smooth width transition
  - correct/wrong pulse (250ms)
  - urgent timer pulse under 10s
  - masked-answer shimmer on hover
  - subtle confetti/ray burst on coin result / win (CSS-only, brief)
- `prefers-reduced-motion: reduce`: disable coin flip animation, pulse, shimmer, and large
  transitions; keep instant state changes.

## 8. Accessibility

- Semantic landmarks: `header`, `main`, `section`.
- Buttons are real `<button>` elements.
- Focus visible outline (high-contrast gold/cobalt ring).
- Live region (`aria-live="polite"`) for turn changes, feedback, and timer warnings.
- Timer warnings at 10s and 5s (text + color change, not color only).
- Minimum touch target: 44x44px.
- Text contrast >= AA.
- No information conveyed by color alone.

## 9. Responsive breakpoints

- Small: < 640px (single column, stacked players/timers)
- Medium: 640–960px (2-column answers, compact player row)
- Large: > 960px (full studio layout)

## 10. Copy deck (FR) — reference

- `Jouer`
- `Coup d'envoi`
- `Coup par coup`
- `Duel`
- `La finale`
- `Bonne réponse !`
- `Mauvaise réponse…`
- `Temps écoulé !`
- `Victoire !`
- `Rejouer`
- `Choisissez la bonne réponse : la visible… ou la masquée ?`
- `Réponse masquée`
- `Oser la réponse masquée ?`
- `Attention, {name} passe en orange.`
- `{name} passe au rouge ! Place au duel.`
- `{name} est éliminé(e).`
- `Pile ou face pour la cagnotte !`
- `Face ! Objectif : 30 000 €`
- `Pile ! Objectif : 10 000 €`
- `Le chrono s'arrête.`
- `Continuez, le chrono tourne…`
- `Victoire ! Ganesh sourit à votre sagesse !`
- `Temps écoulé… La sagesse reviendra !`

Keep copy short and consistent. Prefer one exclamation mark max per message.
