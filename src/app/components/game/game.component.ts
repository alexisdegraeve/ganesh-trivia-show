import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { GameEngineService } from '../../services/game-engine.service';
import { PlayerCardComponent } from '../player-card/player-card.component';
import { QuestionPanelComponent } from '../question-panel/question-panel.component';
import { DuelPanelComponent } from '../duel-panel/duel-panel.component';
import { FinalRoundComponent } from '../final-round/final-round.component';
import { GaneshAvatarComponent } from '../ganesh-avatar/ganesh-avatar.component';

@Component({
  selector: 'app-game',
  imports: [PlayerCardComponent, QuestionPanelComponent, DuelPanelComponent, FinalRoundComponent, GaneshAvatarComponent],
  templateUrl: './game.component.html',
  styleUrl: './game.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GameComponent implements OnInit {
  readonly engine = inject(GameEngineService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly phase = this.engine.phase;
  readonly players = this.engine.players;
  readonly activePlayerId = this.engine.activePlayerId;
  readonly feedback = this.engine.feedback;
  readonly message = this.engine.message;
  readonly duel = this.engine.duel;

  readonly phaseLabel = computed(() => {
    const map: Record<string, string> = {
      LOBBY: 'Accueil',
      ROUND1: "Coup d'envoi",
      ROUND2: 'Coup par coup',
      DUEL: 'Duel',
      ROUND3_COINFLIP: 'La finale',
      ROUND3_PLAY: 'La finale',
      GAME_OVER: 'Fin de partie',
    };
    return map[this.phase()] ?? '';
  });

  readonly isRound1 = computed(() => this.phase() === 'ROUND1');
  readonly isRound2 = computed(() => this.phase() === 'ROUND2');
  readonly isDuel = computed(() => this.phase() === 'DUEL');
  readonly isCoinFlip = computed(() => this.phase() === 'ROUND3_COINFLIP');
  readonly isFinalPlay = computed(() => this.phase() === 'ROUND3_PLAY');
  readonly isGameOver = computed(() => this.phase() === 'GAME_OVER');

  readonly activeRoundMode = computed<'ROUND1' | 'ROUND2'>(() => (this.isRound2() ? 'ROUND2' : 'ROUND1'));

  readonly showQuestionPanel = computed(() => this.isRound1() || this.isRound2());
  readonly showFinal = computed(() => this.isCoinFlip() || this.isFinalPlay());

  readonly winner = computed(() => {
    const id = this.engine.winnerId();
    return id ? this.players().find((p) => p.id === id) ?? null : null;
  });

  readonly humanWon = computed(() => this.engine.winnerId() === 'human');

  readonly topTier = computed(() => {
    const l = this.engine.ladder();
    return l.length ? l[l.length - 1] : 0;
  });

  readonly targetTier = computed(() => {
    const l = this.engine.ladder();
    if (l.length) return l[l.length - 1];
    // Before coin flip, show the possible max
    return this.engine.coinSide() === 'PILE' ? 10000 : 30000;
  });

  readonly jackpotLabel = computed(() => {
    const tier = this.targetTier();
    return `${tier.toLocaleString('fr-FR')} €`;
  });

  ngOnInit(): void {
    const name = this.route.snapshot.queryParamMap.get('name') || 'Vous';
    // Start only if not already in a game (or always start fresh on navigation)
    this.engine.startGame(name);
  }

  goHome(): void {
    this.engine.resetToLobby();
    this.router.navigate(['/']);
  }

  replay(): void {
    const name = this.route.snapshot.queryParamMap.get('name') || this.engine.humanPlayer()?.name || 'Vous';
    this.engine.startGame(name);
  }
}
