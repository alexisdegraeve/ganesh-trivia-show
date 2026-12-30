import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ChoiceQuestion } from '../../models/question.models';
import { DuelState, FeedbackState, Player, PlayerId } from '../../models/game.models';
import { GaneshAvatarComponent } from '../ganesh-avatar/ganesh-avatar.component';

@Component({
  selector: 'app-duel-panel',
  imports: [GaneshAvatarComponent],
  templateUrl: './duel-panel.component.html',
  styleUrl: './duel-panel.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DuelPanelComponent {
  readonly duel = input.required<DuelState>();
  readonly players = input.required<Player[]>();
  readonly question = input<ChoiceQuestion | null>(null);
  readonly isHumanChallenger = input<boolean>(false);
  readonly isHumanOpponent = input<boolean>(false);
  readonly locked = input<boolean>(false);
  readonly feedback = input<FeedbackState | null>(null);
  readonly lastAnswerCorrect = input<boolean | null>(null);
  readonly awaitingContinue = input<boolean>(false);

  readonly pickOpponent = output<PlayerId>();
  readonly answer = output<number>();
  readonly continueAction = output<void>();

  readonly challenger = computed(() => this.players().find((p) => p.id === this.duel().challengerId) ?? null);
  readonly opponent = computed(() => {
    const id = this.duel().opponentId;
    return id ? this.players().find((p) => p.id === id) ?? null : null;
  });
  readonly candidates = computed(() =>
    this.players().filter((p) => p.status !== 'ELIMINATED' && p.id !== this.duel().challengerId),
  );

  readonly needsTarget = computed(() => this.duel().opponentId === null);
  readonly showQuestion = computed(() => this.duel().opponentId !== null && !!this.question());

  readonly cardState = computed<'neutral' | 'pending' | 'correct' | 'wrong'>(() => {
    const last = this.lastAnswerCorrect();
    if (last === true) return 'correct';
    if (last === false) return 'wrong';
    if (this.locked() && !this.duel().result) return 'pending';
    return 'neutral';
  });

  onPick(id: PlayerId): void {
    if (!this.isHumanChallenger() || !this.needsTarget()) return;
    this.pickOpponent.emit(id);
  }

  onAnswer(index: number): void {
    if (!this.isHumanOpponent() || this.locked() || this.duel().result) return;
    this.answer.emit(index);
  }

  letter(i: number): string { return ['A', 'B', 'C', 'D'][i] ?? ''; }
}
