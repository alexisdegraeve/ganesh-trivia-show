import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Player, PlayerStatus } from '../../models/game.models';
import { GaneshAvatarComponent, AvatarMood } from '../ganesh-avatar/ganesh-avatar.component';

@Component({
  selector: 'app-player-card',
  imports: [GaneshAvatarComponent],
  templateUrl: './player-card.component.html',
  styleUrl: './player-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayerCardComponent {
  readonly player = input.required<Player>();
  readonly active = input<boolean>(false);
  readonly isWinner = input<boolean>(false);
  readonly compact = input<boolean>(false);
  readonly showContribution = input<boolean>(false);

  readonly mood = computed<AvatarMood>(() => {
    const p = this.player();
    if (this.isWinner() || p.status === 'WINNER') return 'winner';
    if (p.status === 'ELIMINATED') return 'eliminated';
    if (p.status === 'RED') return 'warning';
    if (p.status === 'ORANGE') return 'warning';
    if (this.active()) return 'thinking';
    return 'idle';
  });

  readonly statusLabel = computed(() => {
    const map: Record<PlayerStatus, string> = {
      GREEN: 'VERT',
      ORANGE: 'ORANGE',
      RED: 'ROUGE',
      ELIMINATED: 'ÉLIMINÉ',
      WINNER: 'GAGNANT',
    };
    return map[this.player().status];
  });

  readonly statusClass = computed(() => this.player().status.toLowerCase());
}

