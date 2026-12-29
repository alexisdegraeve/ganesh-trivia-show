# UX.md — Les 12 Coups de Ganesh

> UX and visual design guide for the game. Player-facing UI copy is **French**.
> This document is in English (engineering-facing) except where it specifies French UI text.

## 1. Product feeling

**Tone:** festive, warm, bright, and playful — like a TV game show, but clean and modern.
**Not:** cluttered, dark, neon-casino, or childish.

The experience should feel like a colorful studio set hosted by a benevolent Ganesh mascot.
The player should always know: *where they are*, *whose turn it is*, *what happens if they fail*,
and *how close they are to winning*.

## 2. Visual direction

### 2.1 Palette (colorful but airy)

Use a light, warm base with saturated accents. Suggested tokens:

| Token | Value | Use |
|---|---|---|
| `--bg` | `#FFF8EF` | Page background (warm cream) |
| `--bg-alt` | `#FFF1D6` | Panels / cards |
| `--ink` | `#2B2A28` | Primary text |
| `--muted` | `#6B665F` | Secondary text |
| `--saffron` | `#F4A623` | Primary brand / Ganesh accent |
| `--saffron-deep` | `#D97706` | Hover/active |
| `--teal` | `#1FA4A9` | Secondary accent / info |
| `--coral` | `#E85D4A` | Danger / wrong / RED |
| `--green` | `#35B66B` | GREEN status / correct |
| `--orange` | `#F59E0B` | ORANGE status |
| `--gold` | `#F6C453` | Win / highlights |
| `--card` | `#FFFFFF` | Card surface |
| `--shadow` | `0 8px 24px rgba(43,42,40,0.08)` | Soft depth |

Rules:
- Keep large areas light. Use saturated colors for status, buttons, and key highlights.
- Never rely on color alone for status (also use labels/icons).
- Maintain WCAG AA contrast for text.

### 2.2 Typography

- Headings: a rounded, friendly display font (e.g. **"Baloo 2"** or **"Nunito"** from Google Fonts).
- Body/UI: **"Nunito Sans"** / **"Nunito"** (clean, readable).
- Numbers/timers: tabular numerals (`font-variant-numeric: tabular-nums`) for stable layout.
- Hierarchy: big question text, medium answer labels, small meta/category labels.

### 2.3 Layout & spacing

- Max content width: 1100px, centered.
- Generous padding (16–24px mobile, 24–40px desktop).
- Card radius: 16–20px. Button radius: 12px.
- Use a soft studio backdrop: warm gradient + subtle decorative shapes (lotus/paisley motifs as
  low-opacity SVG background, not busy).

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

## 5. Screen-by-screen UX

### 5.1 Lobby (`/`)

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

### 5.2 Main game screen

Layout (desktop):
- Top bar: round label + phase badge + small help.
- Left/center: question panel.
- Right/bottom: player cards row (4 in round 1, 3 in round 2, 2 in final).

Layout (mobile):
- Top: round label.
- Players row as compact horizontal cards.
- Question panel full width below.

Player card shows:
- Avatar + name
- Status pill: `VERT` / `ORANGE` / `ROUGE` / `ÉLIMINÉ`
- Pot (`0 €` style display)
- Active-turn highlight (glow/border)

Status pill colors map to status tokens; also include text label.

### 5.3 Round 1 — Coup d'envoi

Prompt area:
- Round title: `Coup d'envoi`
- Instruction: `Choisissez la bonne réponse : la visible… ou la masquée ?`
- Question text (large).

Answers (2 big buttons/cards):
- Button A (visible): shows the visible answer text.
- Button B (masked): shows `Réponse masquée` with a lock/mystery icon; on hover/focus shows
  `Oser la réponse masquée ?` (text hint, not the answer).

Feedback after answer:
- Correct: `Bonne réponse !` (green highlight)
- Wrong: `Mauvaise réponse…` (coral highlight) + show correct answer.
- Status escalation message:
  - to ORANGE: `Attention, {name} passe en orange.`
  - to RED: `{name} passe au rouge ! Place au duel.`

### 5.4 Round 2 — Coup par coup

Prompt area:
- Round title: `Coup par coup`
- Instruction: `Trouvez la bonne réponse parmi les propositions.`

Answers: 4 equal buttons in a 2x2 grid (1 column on small mobile).
Feedback same escalation language as Round 1.

### 5.5 Duel

Modal/panel takeover (clear focus):
- Title: `DUEL`
- Text: `{challenger} est au rouge et choisit son adversaire !`
- If human is challenger: show selectable opponent cards with button `Défier`.
- If AI is challenger: short line ` {challenger} défie {opponent}…` then reveal.
- Duel question shown to the challenged player only.
- Outcome copy:
  - Challenger eliminated: `{challenger} est éliminé(e) ! {opponent} reste en jeu.`
  - Opponent eliminated: `{opponent} se trompe ! {challenger} survit.`

### 5.6 Round 3 — Coin flip + dual timers

Phase A — coin flip:
- Title: `La finale`
- Copy: `Pile ou face pour la cagnotte !`
- Coin animation (CSS 3D flip). Respect `prefers-reduced-motion` (skip to result).
- Result copy:
  - FACE: `Face ! Objectif : 30 000 €`
  - PILE: `Pile ! Objectif : 10 000 €`
- Button: `Lancer la finale`

Phase B — dual timers:
- Two large timer panels (human left/bottom, bot right/top on desktop; stacked on mobile).
- Each timer shows: avatar, name, seconds remaining, progress bar.
- Shared ladder in the middle: 4 paliers, current tier highlighted.
- Shared counter: `Bonnes réponses : X / 12`
- Contribution counter: `Vous : X — {bot} : Y` (both must reach 2).
- Active player's panel glows; inactive panel is dimmed.

Turn feedback:
- Correct: `Bonne réponse ! Le chrono s'arrête.`
- Wrong: `Mauvaise réponse ! Continuez, le chrono tourne…` (same player keeps answering)

End states:
- Human win: `Victoire ! Ganesh sourit à votre sagesse !` + prize tier reached.
- Human lose (timer 0): `Temps écoulé… La sagesse reviendra !`
- Bot win: ` {bot} remporte la finale ! Bravo pour votre parcours.`

Primary end button: `Rejouer`

## 6. Motion

- Use short, purposeful motion (150–300ms). No constant animation.
- Allowed:
  - button hover lift (2px)
  - card enter fade/slide (200ms)
  - coin flip (700ms, skippable via reduced motion)
  - timer bar smooth width transition
  - correct/wrong pulse (250ms)
- `prefers-reduced-motion: reduce`: disable coin flip animation, pulse, and large transitions;
  keep instant state changes.

## 7. Accessibility

- Semantic landmarks: `header`, `main`, `section`.
- Buttons are real `<button>` elements.
- Focus visible outline (high-contrast saffron/teal ring).
- Live region (`aria-live="polite"`) for turn changes, feedback, and timer warnings.
- Timer warnings at 10s and 5s (text + color change, not color only).
- Minimum touch target: 44x44px.
- Text contrast >= AA.
- No information conveyed by color alone.

## 8. Responsive breakpoints

- Small: < 640px (single column, stacked players/timers)
- Medium: 640–960px (2-column answers, compact player row)
- Large: > 960px (full studio layout)

## 9. Copy deck (FR) — reference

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
