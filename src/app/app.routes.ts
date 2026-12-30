import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./components/lobby/lobby.component').then((m) => m.LobbyComponent),
  },
  {
    path: 'jeu',
    loadComponent: () =>
      import('./components/game/game.component').then((m) => m.GameComponent),
  },
  { path: '**', redirectTo: '' },
];
