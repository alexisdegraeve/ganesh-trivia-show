import { Injectable } from '@angular/core';
import { Player, PlayerId } from '../models/game.models';
import { ChoiceQuestion, Round1Question } from '../models/question.models';

export interface BotProfile {
  accuracy: number; // 0..1
  maskRisk: number; // probability to pick masked in round 1 when confident
}

const BOT_PROFILES: Record<string, BotProfile> = {
  'bot-1': { accuracy: 0.78, maskRisk: 0.18 },
  'bot-2': { accuracy: 0.68, maskRisk: 0.12 },
  'bot-3': { accuracy: 0.6, maskRisk: 0.1 },
};

@Injectable({ providedIn: 'root' })
export class AiService {
  private random(): number {
    return Math.random();
  }

  getProfile(botId: PlayerId): BotProfile {
    return BOT_PROFILES[botId] ?? { accuracy: 0.65, maskRisk: 0.1 };
  }

  /** Round 1: decide whether bot picks visible or masked. */
  chooseRound1(botId: PlayerId, question: Round1Question): 'visible' | 'masked' {
    const profile = this.getProfile(botId);
    const roll = this.random();
    const willBeCorrect = roll < profile.accuracy;

    // Sometimes go for the masked answer (TV drama) but mostly when confident.
    const goMasked = this.random() < profile.maskRisk;

    if (willBeCorrect) {
      // Answer correctly: pick the correct side, but occasionally "discover" masked.
      if (question.correctAnswer === 'masked') {
        return this.random() < 0.65 ? 'masked' : 'visible'; // may miss a masked-correct
      }
      // correct is visible
      return goMasked ? 'masked' : 'visible'; // risky masked pick may be wrong
    }

    // Will be wrong: pick the wrong side.
    return question.correctAnswer === 'visible' ? 'masked' : 'visible';
  }

  /** Round 2/3/duel: choose an index. */
  chooseOption(botId: PlayerId, question: ChoiceQuestion): number {
    const profile = this.getProfile(botId);
    const roll = this.random();
    if (roll < profile.accuracy) {
      return question.correctIndex;
    }
    const wrongs = question.choices
      .map((_, i) => i)
      .filter((i) => i !== question.correctIndex);
    return wrongs[Math.floor(this.random() * wrongs.length)] ?? 0;
  }

  /** Duel target: prefer strongest opponent, with slight randomness. */
  chooseDuelTarget(challengerId: PlayerId, opponents: Player[]): PlayerId {
    const candidates = opponents.filter((p) => p.id !== challengerId && p.status !== 'ELIMINATED');
    if (candidates.length === 1) return candidates[0].id;
    // Score: higher correct answers and lower wrong answers is stronger.
    const scored = candidates.map((p) => ({
      id: p.id,
      score: p.correctAnswers * 2 - p.wrongAnswers + (p.status === 'GREEN' ? 1 : 0) + this.random() * 0.8,
    }));
    scored.sort((a, b) => b.score - a.score);
    // 70% pick strongest, 30% pick second
    if (scored.length > 1 && this.random() < 0.3) {
      return scored[1].id;
    }
    return scored[0].id;
  }

  /** Small delay to make bot turns feel natural. */
  thinkDelayMs(): number {
    return 900 + Math.floor(this.random() * 900);
  }

  finalAnswerDelayMs(): number {
    return 700 + Math.floor(this.random() * 900);
  }
}
