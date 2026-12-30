import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { GaneshAvatarComponent } from '../ganesh-avatar/ganesh-avatar.component';

@Component({
  selector: 'app-lobby',
  imports: [FormsModule, GaneshAvatarComponent],
  templateUrl: './lobby.component.html',
  styleUrl: './lobby.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LobbyComponent {
  private readonly router = inject(Router);
  readonly playerName = signal('');

  start(): void {
    const name = this.playerName().trim() || 'Vous';
    this.router.navigate(['/jeu'], { queryParams: { name } });
  }
}
