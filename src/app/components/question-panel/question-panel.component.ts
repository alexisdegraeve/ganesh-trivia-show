import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ChoiceQuestion, Round1Question } from '../../models/question.models';
import { FeedbackState, RoundKind } from '../../models/game.models';

@Component({
  selector: 'app-question-panel',
  templateUrl: './question-panel.component.html',
  styleUrl: './question-panel.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuestionPanelComponent {
  readonly mode = input.required<RoundKind>();
  readonly round1Question = input<Round1Question | null>(null);
  readonly round2Question = input<ChoiceQuestion | null>(null);
  readonly activePlayerName = input<string>('');
  readonly isHumanTurn = input<boolean>(false);
  readonly locked = input<boolean>(false);
  readonly feedback = input<FeedbackState | null>(null);
  readonly revealMasked = input<boolean>(false);
  readonly lastAnswerCorrect = input<boolean | null>(null);
  readonly awaitingContinue = input<boolean>(false);

  readonly chooseRound1 = output<'visible' | 'masked'>();
  readonly chooseRound2 = output<number>();
  readonly continueAction = output<void>();

  readonly title = computed(() => this.mode() === 'ROUND1' ? "Coup d'envoi" : 'Coup par coup');
  readonly instruction = computed(() =>
    this.mode() === 'ROUND1'
      ? 'Choisissez la bonne réponse : la visible… ou la masquée ?'
      : 'Trouvez la bonne réponse parmi les propositions.',
  );

  readonly prompt = computed(() => {
    return this.mode() === 'ROUND1' ? this.round1Question()?.prompt ?? '' : this.round2Question()?.prompt ?? '';
  });

  readonly category = computed(() => {
    return this.mode() === 'ROUND1' ? this.round1Question()?.category ?? '' : this.round2Question()?.category ?? '';
  });

  readonly choices = computed(() => this.round2Question()?.choices ?? []);

  readonly round1Correct = computed(() => this.round1Question()?.correctAnswer ?? null);

  readonly cardState = computed<'neutral' | 'pending' | 'correct' | 'wrong'>(() => {
    const last = this.lastAnswerCorrect();
    if (last === true) return 'correct';
    if (last === false) return 'wrong';
    if (this.locked()) return 'pending';
    return 'neutral';
  });

  canAnswer(): boolean {
    return this.isHumanTurn() && !this.locked();
  }

  onRound1(choice: 'visible' | 'masked'): void {
    if (!this.canAnswer()) return;
    this.chooseRound1.emit(choice);
  }

  onRound2(index: number): void {
    if (!this.canAnswer()) return;
    this.chooseRound2.emit(index);
  }

  round2Letter(i: number): string {
    return ['A', 'B', 'C', 'D'][i] ?? '';
  }

  isCorrectRound2(index: number): boolean {
    const q = this.round2Question();
    return !!q && this.lastAnswerCorrect() !== null && q.correctIndex === index;
  }

  isWrongRound2(index: number): boolean {
    // no direct chosen index tracked; highlight correct when answered
    return false;
  }
}
