import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CoinSide, FeedbackState, Player, PlayerId } from '../../models/game.models';
import { ChoiceQuestion } from '../../models/question.models';
import { TimerBarComponent } from '../timer-bar/timer-bar.component';
import { GaneshAvatarComponent } from '../ganesh-avatar/ganesh-avatar.component';

@Component({
  selector: 'app-final-round',
  imports: [TimerBarComponent, GaneshAvatarComponent],
  templateUrl: './final-round.component.html',
  styleUrl: './final-round.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FinalRoundComponent {
  readonly phase = input.required<'ROUND3_COINFLIP' | 'ROUND3_PLAY'>();
  readonly coinSide = input<CoinSide | null>(null);
  readonly coinFlipping = input<boolean>(false);
  readonly ladder = input<number[]>([]);
  readonly sharedCorrect = input<number>(0);
  readonly targetCorrect = input<number>(12);
  readonly timers = input<Record<string, number>>({});
  readonly activeFinalistId = input<PlayerId | null>(null);
  readonly finalists = input<Player[]>([]);
  readonly question = input<ChoiceQuestion | null>(null);
  readonly isHumanTurn = input<boolean>(false);
  readonly locked = input<boolean>(false);
  readonly feedback = input<FeedbackState | null>(null);
  readonly lastAnswerCorrect = input<boolean | null>(null);
  readonly humanId = input<PlayerId>('human');
  readonly minContribution = input<number>(2);

  readonly flipCoin = output<void>();
  readonly startFinal = output<void>();
  readonly answerFinal = output<number>();

  readonly topTier = computed(() => {
    const l = this.ladder();
    return l.length ? l[l.length - 1] : 0;
  });

  readonly currentTierIndex = computed(() => {
    const tier = Math.floor(this.sharedCorrect() / 3);
    return Math.min(tier, this.ladder().length) - 1;
  });

  readonly leftFinalist = computed(() => {
    const list = this.finalists();
    return list.find((p) => p.kind !== 'human') ?? list[0] ?? null;
  });

  readonly rightFinalist = computed(() => {
    const list = this.finalists();
    return list.find((p) => p.kind === 'human') ?? list[1] ?? null;
  });

  readonly pyramidTiers = computed(() => {
    // display from top (highest) to bottom (lowest) for pyramid visual
    return this.ladder().map((value, index) => ({ value, index })).reverse();
  });

  readonly coinLabel = computed(() => {
    const side = this.coinSide();
    if (!side) return null;
    return side === 'FACE' ? 'FACE' : 'PILE';
  });

  readonly coinResultText = computed(() => {
    const side = this.coinSide();
    if (!side) return '';
    return side === 'FACE' ? 'Face ! Objectif : 30 000 €' : 'Pile ! Objectif : 10 000 €';
  });

  timerFor(playerId: PlayerId): number {
    return this.timers()[playerId] ?? 0;
  }

  isActive(playerId: PlayerId): boolean {
    return this.activeFinalistId() === playerId;
  }

  onFlip(): void { this.flipCoin.emit(); }
  onStart(): void { this.startFinal.emit(); }
  onAnswer(index: number): void {
    if (!this.isHumanTurn() || this.locked()) return;
    this.answerFinal.emit(index);
  }

  letter(i: number): string { return ['A', 'B', 'C', 'D'][i] ?? ''; }

  tierReached(index: number): boolean {
    return index <= this.currentTierIndex();
  }

  contribution(player: Player): number {
    return player.finalCorrectAnswers;
  }
}
