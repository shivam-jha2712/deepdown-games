export interface DeepCutAnswer {
  canonical: string;
  aliases: string[];
  baseWeight: number;
  trivia?: string;
}

export interface DeepCutPrompt {
  id: string;
  mode: "india" | "international";
  category: string;
  prompt: string;
  hint: string;
  answers: DeepCutAnswer[];
}

export interface SizePrompt {
  id: string;
  mode: "india" | "international";
  category: string;
  title: string;
  question: string;
  unit: string;
  unitShort: string;
  actualValue: number;
  minScale: number;
  maxScale: number;
  step: number;
  useLogScale: boolean;
  referenceLabel: string;
  referenceValue: number;
  fact: string;
}
