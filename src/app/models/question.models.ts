export interface Round1Question {
  id: string;
  prompt: string;
  visibleAnswer: string;
  maskedAnswer: string;
  correctAnswer: 'visible' | 'masked';
  category: string;
  explanation: string;
}

export interface ChoiceQuestion {
  id: string;
  prompt: string;
  choices: [string, string, string, string];
  correctIndex: number;
  category: string;
  explanation: string;
}

export type Round2Question = ChoiceQuestion;
export type Round3Question = ChoiceQuestion;

export interface QuestionBanks {
  round1: Round1Question[];
  round2: Round2Question[];
  round3: Round3Question[];
}
