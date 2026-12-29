import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, map, shareReplay } from 'rxjs';
import { QuestionBanks, Round1Question, Round2Question, Round3Question } from '../models/question.models';

@Injectable({ providedIn: 'root' })
export class QuestionService {
  private readonly http = inject(HttpClient);

  private readonly banks$: Observable<QuestionBanks> = forkJoin({
    round1: this.http.get<Round1Question[]>('assets/questions/round-1.json'),
    round2: this.http.get<Round2Question[]>('assets/questions/round-2.json'),
    round3: this.http.get<Round3Question[]>('assets/questions/round-3.json'),
  }).pipe(
    map((banks) => ({
      round1: this.shuffle(banks.round1),
      round2: this.shuffle(banks.round2),
      round3: this.shuffle(banks.round3),
    })),
    shareReplay(1),
  );

  loadBanks(): Observable<QuestionBanks> {
    return this.banks$;
  }

  shuffle<T>(items: T[]): T[] {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  takeNext<T>(queue: T[]): { item: T; rest: T[] } {
    if (queue.length === 0) {
      throw new Error('Question queue exhausted');
    }
    const [item, ...rest] = queue;
    return { item, rest };
  }
}
