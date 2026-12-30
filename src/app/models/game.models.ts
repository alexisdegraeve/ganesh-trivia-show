export type PlayerId = 'human' | 'bot-1' | 'bot-2' | 'bot-3';
export type PlayerKind = 'human' | 'bot';
export type PlayerStatus = 'GREEN' | 'ORANGE' | 'RED' | 'ELIMINATED' | 'WINNER';

export interface Player {
  id: PlayerId;
  kind: PlayerKind;
  name: string;
  avatarColor: 'saffron' | 'teal' | 'coral' | 'plum';
  status: PlayerStatus;
  pot: number;
  correctAnswers: number;
  wrongAnswers: number;
  finalCorrectAnswers: number;
}

export type GamePhase =
  | 'LOBBY'
  | 'ROUND1'
  | 'ROUND2'
  | 'DUEL'
  | 'ROUND3_COINFLIP'
  | 'ROUND3_PLAY'
  | 'GAME_OVER';

export type RoundKind = 'ROUND1' | 'ROUND2';

export interface DuelState {
  challengerId: PlayerId;
  opponentId: PlayerId | null;
  returnPhase: RoundKind;
  questionId: string | null;
  revealed: boolean;
  result: 'pending' | 'challenger_eliminated' | 'opponent_eliminated' | null;
}

export type CoinSide = 'FACE' | 'PILE';

export interface FinalState {
  coinSide: CoinSide | null;
  coinFlipping: boolean;
  ladder: number[];
  topTier: number;
  sharedCorrect: number;
  targetCorrect: number;
  timers: Record<string, number>; // seconds remaining per finalist id
  activeFinalistId: PlayerId | null;
  mustAnswerUntilCorrect: boolean;
  winnerId: PlayerId | null;
  loserReason: string | null;
}

export interface FeedbackState {
  kind: 'correct' | 'wrong' | 'info' | 'danger';
  message: string;
}

export const ROUND1_POT = 100;
export const ROUND2_POT = 200;
export const DUEL_POT_BONUS = 300;
export const FINAL_TARGET_CORRECT = 12;
export const FINAL_PALIER_STEP = 3;
export const FINAL_TIMER_SECONDS = 60;
export const FINAL_MIN_CONTRIBUTION = 2;

export const LADDER_FACE = [300, 3000, 10000, 30000];
export const LADDER_PILE = [100, 1000, 3000, 10000];
