import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type AvatarMood = 'idle' | 'thinking' | 'celebrating' | 'warning' | 'eliminated' | 'winner';
export type AvatarColor = 'saffron' | 'teal' | 'coral' | 'plum';

@Component({
  selector: 'app-ganesh-avatar',
  templateUrl: './ganesh-avatar.component.html',
  styleUrl: './ganesh-avatar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GaneshAvatarComponent {
  readonly mood = input<AvatarMood>('idle');
  readonly color = input<AvatarColor>('saffron');
  readonly label = input<string>('Ganesh');
  readonly size = input<number>(96);

  readonly palette = computed(() => {
    const map: Record<AvatarColor, { main: string; dark: string; light: string }> = {
      saffron: { main: '#F4A623', dark: '#D97706', light: '#FDE8B2' },
      teal: { main: '#1FA4A9', dark: '#167E82', light: '#CFF1F2' },
      coral: { main: '#E85D4A', dark: '#C94A3A', light: '#FAD7D2' },
      plum: { main: '#8B5CF6', dark: '#6D3FCF', light: '#E5DBFF' },
    };
    return map[this.color()];
  });

  readonly isCelebrating = computed(() => this.mood() === 'celebrating' || this.mood() === 'winner');
  readonly isThinking = computed(() => this.mood() === 'thinking');
  readonly isWarning = computed(() => this.mood() === 'warning');
  readonly isEliminated = computed(() => this.mood() === 'eliminated');
  readonly isWinner = computed(() => this.mood() === 'winner');
}
