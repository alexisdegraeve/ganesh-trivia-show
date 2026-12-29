import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-timer-bar',
  templateUrl: './timer-bar.component.html',
  styleUrl: './timer-bar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimerBarComponent {
  readonly value = input.required<number>(); // seconds remaining
  readonly max = input<number>(60);
  readonly label = input<string>('Temps');
  readonly active = input<boolean>(false);

  readonly ratio = computed(() => {
    const m = this.max() || 1;
    return Math.max(0, Math.min(1, this.value() / m));
  });
  readonly percent = computed(() => this.ratio() * 100);
  readonly danger = computed(() => this.value() <= 10);
  readonly critical = computed(() => this.value() <= 5);
  readonly display = computed(() => {
    const s = Math.max(0, Math.floor(this.value()));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem.toString().padStart(2, '0')}`;
  });
}
