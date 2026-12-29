# AGENTS.md — Les 12 Coups de Ganesh

> Engineering handbook for contributors and coding agents working in this repository.
> All rules in this document are normative unless marked as guidance.

## 1. Mission

Build **Les 12 Coups de Ganesh**, a web trivia game inspired by TF1's *Les 12 Coups de Midi*
(September 2026 rules, including the merged final round introduced in late 2025 and
kept/evolved in 2026). The game is a tribute: it uses original Ganesh-themed branding and
original SVG avatars. It does **not** reuse TF1 trademarks, host likenesses, or copyrighted
broadcast assets.

The product goal is a small, polished, deterministic-enough game that is easy to reason about,
test, and extend.

## 2. Source-of-truth rules (do not invent)

The game rules implemented here follow the real show structure as of the 2026 season:

- 4 contestants total: 1 human player + 3 AI opponents.
- 3 elimination phases before the final: **Coup d'envoi**, **Coup par coup**, **Coup fatal / final**.
- The first two phases use the show's mistake-escalation and duel mechanic.
- The final is the 2025/2026 merged formula: the two finalists play **together and against each
  other** with a shared prize ladder, a coin flip that selects the ladder, and individual timers.
- A correct answer during a timed turn stops the active player's clock and passes play on.
- A wrong answer during a timed turn keeps the same player answering until they give a correct
  answer (their clock keeps running).

When a product decision is ambiguous, prefer the behavior that is:
1. Faithful to the TF1 2026 format.
2. Understandable to a first-time player.
3. Simple to test.

Document any deliberate simplification in this file under "Deliberate simplifications".

## 3. Tech stack & hard constraints

- **Angular 22** (latest stable in this repo).
- **Standalone components only**. No NgModules.
- **Signals-first** state. Use `signal`, `computed`, `effect` (sparingly), and signal inputs/queries
  where appropriate.
- **OnPush change detection** on every component (`changeDetection: ChangeDetectionStrategy.OnPush`).
- **Zoneless-ready**: do not depend on Zone.js timing side effects. The app uses the Angular 22
  zoneless default; keep it compatible with `provideZonelessChangeDetection()`.
- **Strict file separation per component**: every component has exactly
  - `*.component.ts`
  - `*.component.html`
  - `*.component.css`
  No inline `template` and no inline `styles`.
- **TypeScript strict mode**. No `any` unless a third-party type forces it (and then contain it).
- **No external UI framework**. CSS is hand-written.
- **No backend**. Questions are static JSON assets.

## 4. Project structure

```
src/
  app/
    app.component.ts|html|css        # Root shell / router outlet
    app.config.ts                   # App providers (zoneless, router, etc.)
    app.routes.ts
    components/
      lobby/                        # Player setup / start screen
      game/                         # Main game orchestrator
      player-card/                  # Contestant avatar + status + pot
      question-panel/               # Question + answers for rounds 1/2
      duel-panel/                   # Duel UI
      final-round/                  # Coin flip + dual timers + shared ladder
      ganesh-avatar/                # SVG Ganesh avatar (state-driven)
      timer-bar/                    # Reusable countdown bar
    models/
      game.models.ts                # Types, enums/unions, state shapes
      question.models.ts            # Question schemas
    services/
      game-engine.service.ts        # State machine & rules (single source of truth)
      question.service.ts           # Load/validate/shuffle question banks
      ai.service.ts                 # AI answer selection & duel target logic
      audio.service.ts              # Optional SFX hooks (no hard dependency)
  assets/
    questions/
      round-1.json
      round-2.json
      round-3.json
scripts/
  validate-questions.mjs            # Node validation script for question banks
AGENTS.md
UX.md
```

Guidance: keep components presentational where possible. The game engine owns rules and phase
transitions; components render signals and dispatch user intents.

## 5. Domain model

### 5.1 Player

```ts
type PlayerId = 'human' | 'bot-1' | 'bot-2' | 'bot-3';
type PlayerKind = 'human' | 'bot';
type PlayerStatus = 'GREEN' | 'ORANGE' | 'RED' | 'ELIMINATED' | 'WINNER';

interface Player {
  id: PlayerId;
  kind: PlayerKind;
  name: string;
  avatarId: string;
  status: PlayerStatus;
  pot: number;          // personal winnings for this run
  correctAnswers: number;
  wrongAnswers: number;
}
```

### 5.2 Phases

```ts
type GamePhase =
  | 'LOBBY'
  | 'ROUND1'          // Coup d'envoi
  | 'ROUND2'          // Coup par coup
  | 'DUEL'            // Sudden-death duel (triggered from ROUND1/ROUND2)
  | 'ROUND3_COINFLIP' // Pile ou face
  | 'ROUND3_PLAY'     // Dual-timer final
  | 'GAME_OVER';
```

The engine must expose a readonly phase signal and a readonly view-model for the active screen.

### 5.3 Question schemas

**Round 1 (visible/masked choice):**
```json
{
  "id": "r1-001",
  "prompt": "...",
  "visibleAnswer": "...",
  "maskedAnswer": "...",
  "correctAnswer": "visible" | "masked",
  "category": "...",
  "explanation": "..."
}
```

**Round 2 (multi-choice / pick the correct one):**
```json
{
  "id": "r2-001",
  "prompt": "...",
  "choices": ["A", "B", "C", "D"],
  "correctIndex": 2,
  "category": "...",
  "explanation": "..."
}
```

**Round 3 (rapid-fire dual-timer):**
```json
{
  "id": "r3-001",
  "prompt": "...",
  "choices": ["A", "B", "C", "D"],
  "correctIndex": 0,
  "category": "...",
  "explanation": "..."
}
```

Rules for question data:
- 100 questions per round file (300 total).
- All IDs globally unique.
- All prompts unique (no duplicates across or within files).
- French language, factually accurate, neutral tone.
- No trick questions, no offensive content.
- `explanation` is short (one sentence) and supports learning.

## 6. Game rules (engine contract)

### 6.1 Setup
- Create 4 players: `human` + 3 bots (`bot-1..3`).
- All start `GREEN`, pot `0`.
- Load and shuffle the 3 question banks independently.
- Pick a random starting active player for Round 1 (human included).

### 6.2 Round 1 — Coup d'envoi
- Active pool: 4 players.
- The active player is shown a Round 1 question with two options:
  - the **visible** answer (shown)
  - the **masked** answer (hidden behind a "?" reveal affordance)
- The player must pick one.
- Scoring:
  - Correct: status unchanged, `correctAnswers++`, small pot gain.
  - Wrong: `wrongAnswers++`, status escalates `GREEN -> ORANGE -> RED`.
- When a player becomes `RED`, the phase transitions to `DUEL`.
- The duel resolves; one player is eliminated. Remaining players return to Round 1.
- Round 1 ends when exactly 1 player has been eliminated (3 remain). Transition to Round 2.
- Reset non-eliminated players' statuses to `GREEN` at round transition (fresh round).

### 6.3 Round 2 — Coup par coup
- Active pool: 3 players.
- The active player is shown a Round 2 multiple-choice question (4 choices).
- Same mistake escalation: `GREEN -> ORANGE -> RED -> DUEL`.
- Duel eliminates 1 player. 2 remain -> transition to Round 3.
- Reset non-eliminated players' statuses to `GREEN` at round transition.

### 6.4 Duel
- Trigger: the player who just reached `RED` is the **challenger**.
- Challenger picks one opponent from the remaining non-eliminated players.
- A duel question is drawn (use Round 2 bank or a dedicated duel pick; keep it deterministic
  within the shuffled queue).
- Only the challenged opponent answers.
- Outcomes:
  - Challenged answers **correctly**: challenger is `ELIMINATED`. Challenged keeps their status;
    their pot absorbs the challenger's pot (TV-show spirit).
  - Challenged answers **wrongly**: challenged is `ELIMINATED`. Challenger survives and is reset to
    `ORANGE` (survived but weakened).
- After resolution, if the game has reached the required remaining-player count for the next phase,
  transition accordingly; otherwise resume the current round.

### 6.5 Round 3 — Coin flip + dual timers (final)
- Active pool: 2 finalists.
- **Coin flip** (`PILE` / `FACE`) decides the prize ladder:
  - `FACE` -> top tier 30 000 (ladder: 300 / 3 000 / 10 000 / 30 000)
  - `PILE` -> top tier 10 000 (ladder: 100 / 1 000 / 3 000 / 10 000)
- Each finalist gets an independent **60-second** countdown timer.
- Players alternate turns. The active finalist's timer runs while they answer.
- On **correct** answer: timer stops, `sharedCorrect++`, turn passes to the other finalist.
- On **wrong** answer: timer keeps running and the same finalist must keep answering until correct.
- Every 3 shared correct answers unlock one ladder tier (paliers). 12 shared correct answers unlock
  the top tier and end the round in victory (if both timers are still > 0).
- **Both finalists must contribute at least 2 correct answers** for a victory to count (prevents
  one-sided carry). If the top tier is reached but this condition is not met, continue play until
  it is.
- Loss conditions:
  - A finalist's timer reaches 0 before the final required correct answer -> that finalist loses.
  - If the human loses, show a clear French defeat message. If the human wins, show a clear French
    victory message.
- When one finalist is eliminated by timer, the other finalist wins the run.

### 6.6 AI behavior
- AI must feel like TV contestants, not random noise.
- Each bot has a hidden accuracy profile (e.g. 0.78 / 0.68 / 0.60) plus a small per-question
  randomness.
- Round 1: AI decides whether to pick visible or masked based on confidence; masked pick is rarer
  but possible.
- Round 2/3: AI picks the correct answer with probability = profile accuracy, otherwise picks a
  plausible wrong choice.
- Duel target selection (when AI is the RED challenger): prefer the strongest-looking opponent
  (highest correctAnswers / lowest wrongAnswers) with slight randomness.
- Round 3 AI must keep answering on wrong answers (same rule as human) and must not stall.

## 7. State machine & implementation rules

- The game engine is the **only** place that mutates game state.
- Expose state as readonly signals/computed values; components call intent methods
  (`startGame()`, `answerRound1(...)`, `answerRound2(...)`, `chooseDuelOpponent(...)`,
  `answerDuel(...)`, `startFinal()`, `answerFinal(...)`, etc.).
- No component-to-component mutable shared state.
- Use `setInterval`/`clearInterval` only inside the engine/timer service and clean up on phase
  changes and destroy. Never leak timers.
- All timer ticks update signals; UI is derived from signals.
- Randomness (`Math.random`) is isolated behind small helper functions so tests can stub them.

## 8. UI/UX implementation rules

- Follow `UX.md` for visual direction.
- All player-facing copy is **French**.
- Keep layouts responsive (mobile-first, works at 360px up to desktop).
- Respect `prefers-reduced-motion`.
- Provide visible focus states and keyboard-accessible answer buttons.
- SVG avatars must be inline-capable Angular components (not external image files required).

## 9. Validation & testing

### 9.1 Question validation script
Provide `scripts/validate-questions.mjs` runnable with:

```bash
node scripts/validate-questions.mjs
```

It must verify:
- each file exists and parses as JSON
- exactly 100 questions per file
- required fields present and correctly typed
- IDs unique globally
- prompts unique globally
- `correctIndex` in range (round 2/3)
- `correctAnswer` is `visible` or `masked` (round 1)
- `choices` has 4 non-empty distinct strings (round 2/3)

The script exits non-zero on any violation.

### 9.2 App checks
- `npm run build` must pass.
- `npm test` should run (default Angular test setup is acceptable). Add at least smoke tests for
  the engine if time allows.

## 10. Commit & change conventions

- Use small, focused commits.
- Suggested prefixes: `feat:`, `fix:`, `docs:`, `content:`, `test:`, `chore:`.
- Do not commit `node_modules` or build output.
- Keep generated files out of version control unless required.

## 11. Deliberate simplifications

- The real show has host banter and TV pacing; we keep pacing tight but minimal.
- "Coup d'envoi" is modeled as the user-specified visible/masked two-option mechanic (a
  TV-inspired adaptation) while preserving the real mistake-escalation and duel structure.
- Round 3 uses a clear 60s-per-finalist timer and a 4-tier shared ladder; the exact euro amounts
  are displayed as game tiers, not real-money payouts.
- No persistence across reloads (a refresh starts a new game).

## 12. Definition of done

- `AGENTS.md` and `UX.md` exist and match the implementation.
- The app runs with `npm start`.
- All 3 question banks exist with 100 unique valid questions each.
- `node scripts/validate-questions.mjs` passes.
- The full game is playable end-to-end: lobby -> round 1 -> duel(s) -> round 2 -> duel -> coin
  flip -> round 3 -> victory/defeat screen.
