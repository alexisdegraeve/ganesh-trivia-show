import { Injectable, computed, inject, signal } from '@angular/core';
import {
  CoinSide,
  DUEL_POT_BONUS,
  DuelState,
  FINAL_MIN_CONTRIBUTION,
  FINAL_PALIER_STEP,
  FINAL_TARGET_CORRECT,
  FINAL_TIMER_SECONDS,
  FeedbackState,
  GamePhase,
  LADDER_FACE,
  LADDER_PILE,
  Player,
  PlayerId,
  ROUND1_POT,
  ROUND2_POT,
  RoundKind,
} from '../models/game.models';
import { ChoiceQuestion, QuestionBanks, Round1Question, Round2Question, Round3Question } from '../models/question.models';
import { AiService } from './ai.service';
import { QuestionService } from './question.service';

function createPlayers(humanName: string): Player[] {
  return [
    { id: 'human', kind: 'human', name: humanName || 'Vous', avatarColor: 'saffron', status: 'GREEN', pot: 0, correctAnswers: 0, wrongAnswers: 0, finalCorrectAnswers: 0 },
    { id: 'bot-1', kind: 'bot', name: 'Ganesh Babu', avatarColor: 'teal', status: 'GREEN', pot: 0, correctAnswers: 0, wrongAnswers: 0, finalCorrectAnswers: 0 },
    { id: 'bot-2', kind: 'bot', name: 'Ganesh Lila', avatarColor: 'coral', status: 'GREEN', pot: 0, correctAnswers: 0, wrongAnswers: 0, finalCorrectAnswers: 0 },
    { id: 'bot-3', kind: 'bot', name: 'Ganesh Om', avatarColor: 'plum', status: 'GREEN', pot: 0, correctAnswers: 0, wrongAnswers: 0, finalCorrectAnswers: 0 },
  ];
}

@Injectable({ providedIn: 'root' })
export class GameEngineService {
  private readonly ai = inject(AiService);
  private readonly questions = inject(QuestionService);

  // Core state
  readonly phase = signal<GamePhase>('LOBBY');
  readonly players = signal<Player[]>(createPlayers('Vous'));
  readonly activePlayerId = signal<PlayerId>('human');
  readonly feedback = signal<FeedbackState | null>(null);
  readonly message = signal<string>('Bienvenue !');

  // Question queues
  private round1Queue: Round1Question[] = [];
  private round2Queue: Round2Question[] = [];
  private round3Queue: Round3Question[] = [];
  private duelQueue: ChoiceQuestion[] = [];

  // Current questions
  readonly currentRound1 = signal<Round1Question | null>(null);
  readonly currentRound2 = signal<Round2Question | null>(null);
  readonly currentDuelQuestion = signal<ChoiceQuestion | null>(null);
  readonly currentFinalQuestion = signal<Round3Question | null>(null);

  // Duel
  readonly duel = signal<DuelState | null>(null);

  // Final
  readonly coinSide = signal<CoinSide | null>(null);
  readonly coinFlipping = signal<boolean>(false);
  readonly ladder = signal<number[]>(LADDER_PILE);
  readonly sharedCorrect = signal<number>(0);
  readonly targetCorrect = signal<number>(FINAL_TARGET_CORRECT);
  readonly timers = signal<Record<string, number>>({});
  readonly activeFinalistId = signal<PlayerId | null>(null);
  readonly mustAnswerUntilCorrect = signal<boolean>(false);
  readonly winnerId = signal<PlayerId | null>(null);
  readonly loserReason = signal<string | null>(null);
  readonly finalMinContribution = FINAL_MIN_CONTRIBUTION;

  // UI control
  readonly inputLocked = signal<boolean>(false);
  readonly revealMasked = signal<boolean>(false);
  readonly lastAnswerCorrect = signal<boolean | null>(null);
  readonly awaitingContinue = signal<boolean>(false);
  private pendingContinue: (() => void) | null = null;

  // timers/handles
  private botTimeout: ReturnType<typeof setTimeout> | null = null;
  private finalInterval: ReturnType<typeof setInterval> | null = null;
  private transitionTimeout: ReturnType<typeof setTimeout> | null = null;

  // Derived
  readonly activePlayer = computed(() => this.players().find((p) => p.id === this.activePlayerId()) ?? null);
  readonly humanPlayer = computed(() => this.players().find((p) => p.id === 'human') ?? null);
  readonly remainingPlayers = computed(() => this.players().filter((p) => p.status !== 'ELIMINATED'));
  readonly finalists = computed(() => this.remainingPlayers().slice(0, 2));
  readonly isHumanTurn = computed(() => {
    const phase = this.phase();
    if (phase === 'ROUND1' || phase === 'ROUND2') return this.activePlayerId() === 'human';
    if (phase === 'DUEL') {
      const d = this.duel();
      if (!d || !d.opponentId) return false;
      // human answers duel only when they are the challenged opponent
      if (d.opponentId === 'human') return true;
      // human is challenger choosing target
      if (d.challengerId === 'human' && d.opponentId === null) return true;
      return false;
    }
    if (phase === 'ROUND3_PLAY') return this.activeFinalistId() === 'human';
    return false;
  });

  readonly currentTierIndex = computed(() => {
    const sc = this.sharedCorrect();
    const tier = Math.floor(sc / FINAL_PALIER_STEP);
    return Math.min(tier, this.ladder().length) - 1; // -1 means none unlocked
  });

  readonly currentTierValue = computed(() => {
    const idx = this.currentTierIndex();
    return idx >= 0 ? this.ladder()[idx] : 0;
  });

  readonly humanContribution = computed(() => this.players().find((p) => p.id === 'human')?.finalCorrectAnswers ?? 0);
  readonly otherFinalistContribution = computed(() => {
    const other = this.remainingPlayers().find((p) => p.id !== 'human');
    return other?.finalCorrectAnswers ?? 0;
  });

  readonly canWinFinal = computed(() => {
    if (this.sharedCorrect() < this.targetCorrect()) return false;
    const finalists = this.remainingPlayers();
    return finalists.every((p) => p.finalCorrectAnswers >= FINAL_MIN_CONTRIBUTION);
  });

  constructor() {
    // Load banks eagerly
    this.questions.loadBanks().subscribe({
      next: (banks) => this.resetBanks(banks),
      error: () => {
        this.message.set('Impossible de charger les questions. Rechargez la page.');
      },
    });
  }

  private resetBanks(banks: QuestionBanks): void {
    this.round1Queue = [...banks.round1];
    this.round2Queue = [...banks.round2];
    this.round3Queue = [...banks.round3];
    this.duelQueue = this.questions.shuffle([...banks.round2, ...banks.round3]);
  }

  startGame(playerName: string): void {
    this.clearTimers();
    this.questions.loadBanks().subscribe((banks) => {
      this.resetBanks(banks);
      this.players.set(createPlayers(playerName.trim() || 'Vous'));
      this.phase.set('ROUND1');
      this.feedback.set(null);
      this.winnerId.set(null);
      this.loserReason.set(null);
      this.duel.set(null);
      this.coinSide.set(null);
      this.coinFlipping.set(false);
      this.sharedCorrect.set(0);
      this.timers.set({});
      this.activeFinalistId.set(null);
      this.mustAnswerUntilCorrect.set(false);
      this.inputLocked.set(false);
      this.revealMasked.set(false);
      this.lastAnswerCorrect.set(null);
      this.awaitingContinue.set(false);
      this.pendingContinue = null;
      this.message.set('Coup d\'envoi : à vous de jouer !');
      // Random starting player among the 4
      const allIds: PlayerId[] = ['human', 'bot-1', 'bot-2', 'bot-3'];
      const start = allIds[Math.floor(Math.random() * allIds.length)];
      this.activePlayerId.set(start);
      this.dealRound1();
      this.maybeRunBotTurn();
    });
  }

  // ---------- ROUND 1 ----------
  private dealRound1(): void {
    const q = this.drawRound1();
    this.currentRound1.set(q);
    this.revealMasked.set(false);
    this.lastAnswerCorrect.set(null);
  }

  private drawRound1(): Round1Question {
    if (this.round1Queue.length === 0) {
      // recycle from round2 as fallback (should not happen with 100 questions)
      throw new Error('Round 1 question queue exhausted');
    }
    return this.round1Queue.shift() as Round1Question;
  }

  answerRound1(choice: 'visible' | 'masked'): void {
    if (this.phase() !== 'ROUND1' || this.inputLocked()) return;
    if (this.activePlayerId() !== 'human') return;
    const q = this.currentRound1();
    if (!q) return;
    this.inputLocked.set(true);
    this.revealMasked.set(true);
    this.resolveRound1Answer('human', q, choice);
  }

  private resolveRound1Answer(playerId: PlayerId, q: Round1Question, choice: 'visible' | 'masked'): void {
    const correct = choice === q.correctAnswer;
    this.lastAnswerCorrect.set(correct);
    const player = this.getPlayer(playerId);
    if (!player) return;

    if (correct) {
      this.patchPlayer(playerId, (p) => ({ ...p, correctAnswers: p.correctAnswers + 1, pot: p.pot + ROUND1_POT }));
      this.feedback.set({ kind: 'correct', message: `Bonne réponse ! ${q.explanation}` });
      this.scheduleContinue(() => this.advanceAfterRound1Safe(playerId, false));
    } else {
      const newStatus = this.escalateStatus(player.status);
      this.patchPlayer(playerId, (p) => ({ ...p, wrongAnswers: p.wrongAnswers + 1, status: newStatus }));
      if (newStatus === 'ORANGE') {
        this.feedback.set({ kind: 'wrong', message: `Mauvaise réponse… Attention, ${player.name} passe en orange. ${q.explanation}` });
        this.scheduleContinue(() => this.advanceAfterRound1Safe(playerId, false));
      } else {
        // RED -> duel
        this.feedback.set({ kind: 'danger', message: `Mauvaise réponse… ${player.name} passe au rouge ! Place au duel.` });
        this.scheduleContinue(() => this.triggerDuel(playerId, 'ROUND1'));
      }
    }
  }

  private advanceAfterRound1Safe(currentId: PlayerId, wasDuel: boolean): void {
    if (this.phase() !== 'ROUND1') return;
    // Check if round 1 is over (only 3 remain)
    const remaining = this.remainingPlayers();
    if (remaining.length <= 3) {
      this.transitionToRound2();
      return;
    }
    this.advanceTurn(currentId);
    this.dealRound1();
    this.inputLocked.set(false);
    this.maybeRunBotTurn();
  }

  // ---------- ROUND 2 ----------
  private dealRound2(): void {
    const q = this.drawRound2();
    this.currentRound2.set(q);
    this.lastAnswerCorrect.set(null);
  }

  private drawRound2(): Round2Question {
    if (this.round2Queue.length === 0) throw new Error('Round 2 question queue exhausted');
    return this.round2Queue.shift() as Round2Question;
  }

  answerRound2(choiceIndex: number): void {
    if (this.phase() !== 'ROUND2' || this.inputLocked()) return;
    if (this.activePlayerId() !== 'human') return;
    const q = this.currentRound2();
    if (!q) return;
    this.inputLocked.set(true);
    this.resolveRound2Answer('human', q, choiceIndex);
  }

  private resolveRound2Answer(playerId: PlayerId, q: Round2Question, choiceIndex: number): void {
    const correct = choiceIndex === q.correctIndex;
    this.lastAnswerCorrect.set(correct);
    const player = this.getPlayer(playerId);
    if (!player) return;

    if (correct) {
      this.patchPlayer(playerId, (p) => ({ ...p, correctAnswers: p.correctAnswers + 1, pot: p.pot + ROUND2_POT }));
      this.feedback.set({ kind: 'correct', message: `Bonne réponse ! ${q.explanation}` });
      this.scheduleContinue(() => this.advanceAfterRound2Safe(playerId));
    } else {
      const newStatus = this.escalateStatus(player.status);
      this.patchPlayer(playerId, (p) => ({ ...p, wrongAnswers: p.wrongAnswers + 1, status: newStatus }));
      if (newStatus === 'ORANGE') {
        this.feedback.set({ kind: 'wrong', message: `Mauvaise réponse… Attention, ${player.name} passe en orange. ${q.explanation}` });
        this.scheduleContinue(() => this.advanceAfterRound2Safe(playerId));
      } else {
        this.feedback.set({ kind: 'danger', message: `Mauvaise réponse… ${player.name} passe au rouge ! Place au duel.` });
        this.scheduleContinue(() => this.triggerDuel(playerId, 'ROUND2'));
      }
    }
  }

  private advanceAfterRound2Safe(currentId: PlayerId): void {
    if (this.phase() !== 'ROUND2') return;
    const remaining = this.remainingPlayers();
    if (remaining.length <= 2) {
      this.transitionToFinal();
      return;
    }
    this.advanceTurn(currentId);
    this.dealRound2();
    this.inputLocked.set(false);
    this.maybeRunBotTurn();
  }

  private transitionToRound2(): void {
    this.awaitingContinue.set(false);
    this.pendingContinue = null;
    this.resetStatusesForNewRound();
    this.phase.set('ROUND2');
    this.message.set('Coup par coup : il ne doit en rester que deux !');
    this.feedback.set({ kind: 'info', message: 'Nouveau round ! Les compteurs repartent au vert.' });
    // Active player is first remaining
    const remaining = this.remainingPlayers();
    this.activePlayerId.set(remaining[0]?.id ?? 'human');
    this.dealRound2();
    this.inputLocked.set(false);
    this.afterAnswerDelay(() => this.maybeRunBotTurn(), 800);
  }

  private transitionToFinal(): void {
    this.clearTimers();
    this.awaitingContinue.set(false);
    this.pendingContinue = null;
    this.resetStatusesForNewRound();
    this.phase.set('ROUND3_COINFLIP');
    this.message.set('La finale ! Pile ou face pour la cagnotte.');
    this.feedback.set({ kind: 'info', message: 'Ils ne sont plus que deux. Place à la finale !' });
    this.coinSide.set(null);
    this.coinFlipping.set(false);
    this.sharedCorrect.set(0);
    this.timers.set({});
    this.activeFinalistId.set(null);
    this.winnerId.set(null);
    this.loserReason.set(null);
    this.inputLocked.set(false);
  }

  // ---------- DUEL ----------
  private triggerDuel(challengerId: PlayerId, returnPhase: RoundKind): void {
    this.clearBotTimeout();
    this.awaitingContinue.set(false);
    this.pendingContinue = null;
    this.phase.set('DUEL');
    this.inputLocked.set(false);
    this.lastAnswerCorrect.set(null);
    const challenger = this.getPlayer(challengerId);
    const q = this.drawDuelQuestion();
    this.currentDuelQuestion.set(q);
    this.duel.set({
      challengerId,
      opponentId: null,
      returnPhase,
      questionId: q.id,
      revealed: false,
      result: null,
    });
    this.message.set(`${challenger?.name ?? 'Un joueur'} est au rouge et choisit son adversaire !`);
    this.feedback.set({ kind: 'danger', message: `${challenger?.name ?? 'Un joueur'} doit défier un adversaire.` });

    // If AI is challenger, auto-pick
    if (challenger?.kind === 'bot') {
      this.afterAnswerDelay(() => this.autoPickDuelTarget(), 1200);
    }
  }

  private drawDuelQuestion(): ChoiceQuestion {
    if (this.duelQueue.length === 0) {
      this.duelQueue = this.questions.shuffle([...this.round2Queue, ...this.round3Queue]);
    }
    return this.duelQueue.shift() as ChoiceQuestion;
  }

  private autoPickDuelTarget(): void {
    const d = this.duel();
    if (!d || d.opponentId) return;
    const targetId = this.ai.chooseDuelTarget(d.challengerId, this.remainingPlayers());
    this.commitDuelTarget(targetId);
  }

  chooseDuelOpponent(opponentId: PlayerId): void {
    const d = this.duel();
    if (!d || d.opponentId) return;
    if (d.challengerId !== 'human') return;
    if (opponentId === 'human') return;
    const target = this.getPlayer(opponentId);
    if (!target || target.status === 'ELIMINATED') return;
    this.commitDuelTarget(opponentId);
  }

  private commitDuelTarget(opponentId: PlayerId): void {
    const d = this.duel();
    if (!d) return;
    const challenger = this.getPlayer(d.challengerId);
    const opponent = this.getPlayer(opponentId);
    this.duel.set({ ...d, opponentId });
    this.message.set(`${challenger?.name ?? 'Le challenger'} défie ${opponent?.name ?? 'un adversaire'} !`);
    this.feedback.set({ kind: 'info', message: `${opponent?.name ?? "L'adversaire"} doit répondre correctement pour survivre.` });

    // If the challenged opponent is a bot, auto-answer
    if (opponent?.kind === 'bot') {
      this.inputLocked.set(true);
      this.afterAnswerDelay(() => this.autoAnswerDuel(), this.ai.thinkDelayMs() + 400);
    } else {
      this.inputLocked.set(false);
    }
  }

  answerDuel(choiceIndex: number): void {
    const d = this.duel();
    if (!d || !d.opponentId || d.result) return;
    if (d.opponentId !== 'human') return;
    if (this.inputLocked()) return;
    this.inputLocked.set(true);
    this.resolveDuel(choiceIndex);
  }

  private autoAnswerDuel(): void {
    const d = this.duel();
    const q = this.currentDuelQuestion();
    if (!d || !d.opponentId || !q || d.result) return;
    const choice = this.ai.chooseOption(d.opponentId, q);
    this.resolveDuel(choice);
  }

  private resolveDuel(choiceIndex: number): void {
    const d = this.duel();
    const q = this.currentDuelQuestion();
    if (!d || !d.opponentId || !q) return;
    const correct = choiceIndex === q.correctIndex;
    this.lastAnswerCorrect.set(correct);
    const challenger = this.getPlayer(d.challengerId);
    const opponent = this.getPlayer(d.opponentId);
    if (!challenger || !opponent) return;

    if (correct) {
      // Challenger eliminated, opponent survives and absorbs pot
      this.patchPlayer(opponent.id, (p) => ({ ...p, correctAnswers: p.correctAnswers + 1, pot: p.pot + challenger.pot + DUEL_POT_BONUS }));
      this.patchPlayer(challenger.id, (p) => ({ ...p, status: 'ELIMINATED' }));
      this.duel.set({ ...d, revealed: true, result: 'challenger_eliminated' });
      this.feedback.set({ kind: 'correct', message: `Bonne réponse ! ${opponent.name} reste en jeu. ${challenger.name} est éliminé(e).` });
    } else {
      // Opponent eliminated, challenger survives as ORANGE
      this.patchPlayer(challenger.id, (p) => ({ ...p, status: 'ORANGE', pot: p.pot + opponent.pot }));
      this.patchPlayer(opponent.id, (p) => ({ ...p, status: 'ELIMINATED', wrongAnswers: p.wrongAnswers + 1 }));
      this.duel.set({ ...d, revealed: true, result: 'opponent_eliminated' });
      this.feedback.set({ kind: 'wrong', message: `Mauvaise réponse… ${opponent.name} est éliminé(e) ! ${challenger.name} survit.` });
    }

    this.scheduleContinue(() => this.resumeAfterDuel());
  }

  private resumeAfterDuel(): void {
    const d = this.duel();
    if (!d) return;
    const returnPhase = d.returnPhase;
    this.duel.set(null);
    this.currentDuelQuestion.set(null);
    this.inputLocked.set(false);

    const human = this.getPlayer('human');
    if (human && human.status === 'ELIMINATED') {
      this.clearTimers();
      const winner = this.remainingPlayers()[0] ?? null;
      if (winner) this.patchPlayer(winner.id, (p) => ({ ...p, status: 'WINNER' }));
      this.winnerId.set(winner?.id ?? null);
      this.loserReason.set("Vous avez été éliminé(e) lors du duel.");
      this.phase.set('GAME_OVER');
      this.message.set("Vous avez été éliminé(e)…");
      this.feedback.set({ kind: 'danger', message: "Vous avez été éliminé(e) lors du duel. La sagesse reviendra !" });
      return;
    }

    const remaining = this.remainingPlayers();
    if (remaining.length <= 2) {
      this.transitionToFinal();
      return;
    }
    if (remaining.length <= 3 && returnPhase === 'ROUND1') {
      this.transitionToRound2();
      return;
    }

    // Resume current round
    this.phase.set(returnPhase);
    // pick next active player (first remaining that isn't the eliminated one contextually)
    const next = this.nextActiveAfterElimination(d.challengerId, d.opponentId);
    this.activePlayerId.set(next);
    if (returnPhase === 'ROUND1') {
      this.dealRound1();
    } else {
      this.dealRound2();
    }
    this.message.set(returnPhase === 'ROUND1' ? "On reprend le Coup d'envoi." : 'On reprend le Coup par coup.');
    this.maybeRunBotTurn();
  }

  private nextActiveAfterElimination(challengerId: PlayerId, opponentId: PlayerId | null): PlayerId {
    const remaining = this.remainingPlayers();
    // Prefer the survivor of the duel to continue, else first remaining
    const survivorId = remaining.find((p) => p.id === challengerId)?.id
      ?? (opponentId ? remaining.find((p) => p.id === opponentId)?.id : undefined)
      ?? remaining[0]?.id
      ?? 'human';
    return survivorId;
  }

  // ---------- ROUND 3 / FINAL ----------
  flipCoin(): void {
    if (this.phase() !== 'ROUND3_COINFLIP' || this.coinFlipping()) return;
    this.coinFlipping.set(true);
    this.message.set('La pièce tourne...');
    // Animate for ~1200ms then resolve
    this.afterAnswerDelay(() => {
      const side: CoinSide = Math.random() < 0.5 ? 'FACE' : 'PILE';
      this.coinSide.set(side);
      this.coinFlipping.set(false);
      if (side === 'FACE') {
        this.ladder.set([...LADDER_FACE]);
        this.message.set('Face ! Objectif : 30 000 €');
        this.feedback.set({ kind: 'info', message: 'Face ! La cagnotte peut grimper jusqu\'à 30 000 €.' });
      } else {
        this.ladder.set([...LADDER_PILE]);
        this.message.set('Pile ! Objectif : 10 000 €');
        this.feedback.set({ kind: 'info', message: 'Pile ! La cagnotte peut grimper jusqu\'à 10 000 €.' });
      }
    }, 1200);
  }

  startFinalRound(): void {
    if (this.phase() !== 'ROUND3_COINFLIP') return;
    if (!this.coinSide()) return;
    this.clearTimers();
    const finalists = this.remainingPlayers();
    if (finalists.length < 2) return;
    const t: Record<string, number> = {};
    for (const p of finalists) t[p.id] = FINAL_TIMER_SECONDS;
    this.timers.set(t);
    this.sharedCorrect.set(0);
    // reset final contributions
    for (const p of finalists) {
      this.patchPlayer(p.id, (pl) => ({ ...pl, finalCorrectAnswers: 0 }));
    }
    // Human starts if present, else first finalist
    const humanInFinal = finalists.find((p) => p.id === 'human');
    const first = humanInFinal ? humanInFinal.id : finalists[0].id;
    this.activeFinalistId.set(first);
    this.mustAnswerUntilCorrect.set(false);
    this.phase.set('ROUND3_PLAY');
    this.message.set('La finale commence ! Chaque bonne réponse stoppe votre chrono.');
    this.feedback.set({ kind: 'info', message: 'À tour de rôle. Répondez juste pour passer la main.' });
    this.dealFinalQuestion();
    this.startFinalTimer();
    this.maybeRunBotFinalTurn();
  }

  private dealFinalQuestion(): void {
    this.lastAnswerCorrect.set(null);
    this.feedback.set(null);
    if (this.round3Queue.length === 0) {
      // recycle
      this.questions.loadBanks().subscribe((banks) => {
        this.round3Queue = this.questions.shuffle([...banks.round3]);
        this.lastAnswerCorrect.set(null);
        this.currentFinalQuestion.set(this.round3Queue.shift() ?? null);
      });
      return;
    }
    this.currentFinalQuestion.set(this.round3Queue.shift() ?? null);
  }

  private startFinalTimer(): void {
    this.clearFinalInterval();
    this.finalInterval = setInterval(() => {
      this.tickFinalTimer();
    }, 1000);
  }

  private tickFinalTimer(): void {
    if (this.phase() !== 'ROUND3_PLAY') return;
    const activeId = this.activeFinalistId();
    if (!activeId) return;
    const current = { ...this.timers() };
    const left = (current[activeId] ?? 0) - 1;
    current[activeId] = Math.max(0, left);
    this.timers.set(current);
    if (left <= 0) {
      this.handleFinalTimeout(activeId);
    }
  }

  private handleFinalTimeout(loserId: PlayerId): void {
    this.clearFinalInterval();
    this.clearBotTimeout();
    const loser = this.getPlayer(loserId);
    const winner = this.remainingPlayers().find((p) => p.id !== loserId) ?? null;
    if (winner) {
      this.patchPlayer(winner.id, (p) => ({ ...p, status: 'WINNER' }));
    }
    if (loser) {
      this.patchPlayer(loser.id, (p) => ({ ...p, status: 'ELIMINATED' }));
    }
    this.winnerId.set(winner?.id ?? null);
    this.loserReason.set(`Temps écoulé pour ${loser?.name ?? 'un joueur'}.`);
    this.phase.set('GAME_OVER');

    if (loserId === 'human') {
      this.message.set('Temps écoulé… La sagesse reviendra !');
      this.feedback.set({ kind: 'danger', message: `Temps écoulé pour vous. ${winner?.name ?? "L'adversaire"} remporte la finale !` });
    } else {
      this.message.set('Victoire ! Ganesh sourit à votre sagesse !');
      this.feedback.set({ kind: 'correct', message: `Temps écoulé pour ${loser?.name ?? "l'adversaire"}. Vous remportez la finale !` });
    }
  }

  answerFinal(choiceIndex: number): void {
    if (this.phase() !== 'ROUND3_PLAY' || this.inputLocked()) return;
    if (this.activeFinalistId() !== 'human') return;
    const q = this.currentFinalQuestion();
    if (!q) return;
    this.inputLocked.set(true);
    this.resolveFinalAnswer('human', q, choiceIndex);
  }

  private resolveFinalAnswer(playerId: PlayerId, q: Round3Question, choiceIndex: number): void {
    if (this.phase() !== 'ROUND3_PLAY') return;
    // Guard: if timer already hit 0
    if ((this.timers()[playerId] ?? 0) <= 0) {
      this.inputLocked.set(false);
      return;
    }
    const correct = choiceIndex === q.correctIndex;
    this.lastAnswerCorrect.set(correct);
    const player = this.getPlayer(playerId);
    if (!player) return;

    if (correct) {
      this.patchPlayer(playerId, (p) => ({
        ...p,
        correctAnswers: p.correctAnswers + 1,
        finalCorrectAnswers: p.finalCorrectAnswers + 1,
        pot: p.pot + 50,
      }));
      const newShared = this.sharedCorrect() + 1;
      this.sharedCorrect.set(newShared);
      this.mustAnswerUntilCorrect.set(false);
      this.feedback.set({ kind: 'correct', message: `Bonne réponse ! Le chrono s'arrête. ${q.explanation}` });

      // Check win condition
      if (newShared >= this.targetCorrect() && this.everyFinalistContributed()) {
        this.endFinalVictory();
        return;
      }

      // Pass turn to other finalist
      this.afterAnswerDelay(() => {
        this.passFinalTurn(playerId);
        this.dealFinalQuestion();
        this.inputLocked.set(false);
        this.maybeRunBotFinalTurn();
      }, 900);
    } else {
      this.patchPlayer(playerId, (p) => ({ ...p, wrongAnswers: p.wrongAnswers + 1 }));
      this.mustAnswerUntilCorrect.set(true);
      this.feedback.set({ kind: 'wrong', message: `Mauvaise réponse ! Continuez, le chrono tourne…` });
      // Same player must keep answering
      this.afterAnswerDelay(() => {
        // if timer ran out during delay, timeout handler will have handled it
        if (this.phase() !== 'ROUND3_PLAY') return;
        if ((this.timers()[playerId] ?? 0) <= 0) return;
        this.dealFinalQuestion();
        this.inputLocked.set(false);
        if (playerId !== 'human') {
          this.maybeRunBotFinalTurn();
        }
        // if human, they just answer again
      }, 900);
    }
  }

  private everyFinalistContributed(): boolean {
    const finalists = this.remainingPlayers();
    return finalists.every((p) => p.finalCorrectAnswers >= FINAL_MIN_CONTRIBUTION);
  }

  private endFinalVictory(): void {
    this.clearFinalInterval();
    this.clearBotTimeout();
    const finalists = this.remainingPlayers();
    // Winner is the one with more final correct answers; tie -> human if present else first
    const sorted = [...finalists].sort((a, b) => b.finalCorrectAnswers - a.finalCorrectAnswers || b.correctAnswers - a.correctAnswers);
    const winner = sorted[0];
    const loser = sorted[1];
    if (winner) this.patchPlayer(winner.id, (p) => ({ ...p, status: 'WINNER' }));
    if (loser) this.patchPlayer(loser.id, (p) => ({ ...p, status: 'ELIMINATED' }));
    this.winnerId.set(winner?.id ?? null);
    this.loserReason.set(null);
    this.phase.set('GAME_OVER');
    const tier = this.ladder()[this.ladder().length - 1] ?? 0;
    if (winner?.id === 'human') {
      this.message.set('Victoire ! Ganesh sourit à votre sagesse !');
      this.feedback.set({ kind: 'correct', message: `Bravo ! Vous atteignez le palier de ${tier.toLocaleString('fr-FR')} € ensemble.` });
    } else {
      this.message.set(`${winner?.name ?? 'Un adversaire'} remporte la finale !`);
      this.feedback.set({ kind: 'info', message: `Le palier de ${tier.toLocaleString('fr-FR')} € est atteint. ${winner?.name ?? 'Le gagnant'} l'emporte.` });
    }
  }

  private passFinalTurn(currentId: PlayerId): void {
    const finalists = this.remainingPlayers();
    const other = finalists.find((p) => p.id !== currentId);
    if (other) this.activeFinalistId.set(other.id);
  }

  // ---------- BOT TURN RUNNERS ----------
  private maybeRunBotTurn(): void {
    this.clearBotTimeout();
    const phase = this.phase();
    if (phase !== 'ROUND1' && phase !== 'ROUND2') return;
    const active = this.activePlayer();
    if (!active || active.kind !== 'bot') {
      this.inputLocked.set(false);
      return;
    }
    this.inputLocked.set(true);
    const delay = this.ai.thinkDelayMs();
    this.botTimeout = setTimeout(() => {
      if (this.phase() === 'ROUND1') this.runBotRound1();
      else if (this.phase() === 'ROUND2') this.runBotRound2();
    }, delay);
  }

  private runBotRound1(): void {
    if (this.phase() !== 'ROUND1') return;
    const active = this.activePlayer();
    const q = this.currentRound1();
    if (!active || active.kind !== 'bot' || !q) { this.inputLocked.set(false); return; }
    this.message.set(`${active.name} réfléchit...`);
    const choice = this.ai.chooseRound1(active.id, q);
    if (choice === 'masked') this.revealMasked.set(true);
    this.resolveRound1Answer(active.id, q, choice);
  }

  private runBotRound2(): void {
    if (this.phase() !== 'ROUND2') return;
    const active = this.activePlayer();
    const q = this.currentRound2();
    if (!active || active.kind !== 'bot' || !q) { this.inputLocked.set(false); return; }
    this.message.set(`${active.name} réfléchit...`);
    const choice = this.ai.chooseOption(active.id, q);
    this.resolveRound2Answer(active.id, q, choice);
  }

  private maybeRunBotFinalTurn(): void {
    this.clearBotTimeout();
    if (this.phase() !== 'ROUND3_PLAY') return;
    const activeId = this.activeFinalistId();
    if (!activeId || activeId === 'human') return;
    const active = this.getPlayer(activeId);
    if (!active || active.kind !== 'bot') return;
    this.inputLocked.set(true);
    this.message.set(`${active.name} réfléchit...`);
    const delay = this.ai.finalAnswerDelayMs();
    this.botTimeout = setTimeout(() => {
      if (this.phase() !== 'ROUND3_PLAY') return;
      const q = this.currentFinalQuestion();
      const aid = this.activeFinalistId();
      if (!q || !aid || aid === 'human') { this.inputLocked.set(false); return; }
      // If timer ran out
      if ((this.timers()[aid] ?? 0) <= 0) { this.inputLocked.set(false); return; }
      const choice = this.ai.chooseOption(aid, q);
      this.resolveFinalAnswer(aid, q, choice);
    }, delay);
  }

  // ---------- HELPERS ----------
  private getPlayer(id: PlayerId): Player | undefined {
    return this.players().find((p) => p.id === id);
  }

  private patchPlayer(id: PlayerId, updater: (p: Player) => Player): void {
    this.players.update((list) => list.map((p) => (p.id === id ? updater(p) : p)));
  }

  private escalateStatus(status: Player['status']): Player['status'] {
    if (status === 'GREEN') return 'ORANGE';
    if (status === 'ORANGE') return 'RED';
    return 'RED';
  }

  private resetStatusesForNewRound(): void {
    this.players.update((list) =>
      list.map((p) => (p.status === 'ELIMINATED' || p.status === 'WINNER' ? p : { ...p, status: 'GREEN' })),
    );
  }

  private advanceTurn(currentId: PlayerId): void {
    const remaining = this.remainingPlayers();
    if (remaining.length === 0) return;
    const ids = remaining.map((p) => p.id);
    const idx = ids.indexOf(currentId);
    const next = ids[(idx + 1) % ids.length];
    this.activePlayerId.set(next);
    const nextPlayer = this.getPlayer(next);
    this.message.set(next === 'human' ? 'À vous de jouer !' : `${nextPlayer?.name ?? 'Un joueur'} réfléchit...`);
  }

  private afterAnswerDelay(fn: () => void, ms = 1500): void {
    this.clearTransitionTimeout();
    this.transitionTimeout = setTimeout(fn, ms);
  }

  private scheduleContinue(fn: () => void): void {
    this.clearTransitionTimeout();
    this.pendingContinue = fn;
    this.awaitingContinue.set(true);
    this.message.set('Cliquez sur « Continuer » pour passer à la suite.');
  }

  continueGame(): void {
    const fn = this.pendingContinue;
    if (!fn) return;
    this.pendingContinue = null;
    this.awaitingContinue.set(false);
    fn();
  }

  private clearBotTimeout(): void {
    if (this.botTimeout) { clearTimeout(this.botTimeout); this.botTimeout = null; }
  }

  private clearTransitionTimeout(): void {
    if (this.transitionTimeout) { clearTimeout(this.transitionTimeout); this.transitionTimeout = null; }
  }

  private clearFinalInterval(): void {
    if (this.finalInterval) { clearInterval(this.finalInterval); this.finalInterval = null; }
  }

  private clearTimers(): void {
    this.clearBotTimeout();
    this.clearTransitionTimeout();
    this.clearFinalInterval();
  }

  // Public for components
  resetToLobby(): void {
    this.clearTimers();
    this.phase.set('LOBBY');
    this.players.set(createPlayers('Vous'));
    this.feedback.set(null);
    this.message.set('Bienvenue !');
    this.currentRound1.set(null);
    this.currentRound2.set(null);
    this.currentDuelQuestion.set(null);
    this.currentFinalQuestion.set(null);
    this.duel.set(null);
    this.winnerId.set(null);
    this.loserReason.set(null);
    this.inputLocked.set(false);
    this.awaitingContinue.set(false);
    this.pendingContinue = null;
  }

  getLadderForSide(side: CoinSide): number[] {
    return side === 'FACE' ? [...LADDER_FACE] : [...LADDER_PILE];
  }

  formatTime(seconds: number): string {
    const s = Math.max(0, Math.floor(seconds));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem.toString().padStart(2, '0')}`;
  }
}
