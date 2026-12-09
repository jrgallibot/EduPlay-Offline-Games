// Math utility functions
export const random = (min: number, max: number): number => {
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

export const randomFloat = (min: number, max: number): number => {
  return Math.random() * (max - min) + min;
};

export const shuffle = <T>(array: T[]): T[] => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

export type Difficulty = 'easy' | 'normal' | 'hard';

/**
 * Generates kid-friendly math questions with infinite level support.
 * - Easy: tiny numbers (1–5 on Level 1, capped at 10 even at Level 100+), addition first,
 *   gentle non-negative subtraction on higher levels, 3 clear options.
 * - Normal: addition, subtraction, multiplication scaling smoothly up to level 12 complexity.
 * - Hard: bigger numbers & all operations, 4 options.
 */
export const generateMathQuestion = (
  level: number = 1,
  difficulty: Difficulty = 'normal'
): { question: string; answer: number; options: number[] } => {
  const safeLevel = Math.max(1, level);

  let a: number;
  let b: number;
  let answer: number;
  let question: string;

  if (difficulty === 'easy') {
    const maxEasy = Math.min(10, 4 + Math.min(6, safeLevel));
    const allowSub = safeLevel >= 4 && Math.random() < 0.3;
    if (allowSub) {
      const n1 = random(2, maxEasy);
      const n2 = random(1, n1);
      a = n1;
      b = n2;
      answer = a - b;
      question = `${a} - ${b}`;
    } else {
      a = random(1, Math.max(3, Math.floor(maxEasy * 0.8)));
      b = random(1, Math.max(3, Math.floor(maxEasy * 0.8)));
      answer = a + b;
      question = `${a} + ${b}`;
    }
  } else {
    const cappedLevel = Math.min(12, safeLevel);
    const effectiveLevel = difficulty === 'hard' ? cappedLevel + 1 : cappedLevel;
    const operations = ['+', '-', '*'] as const;
    const maxOpIndex =
      difficulty === 'hard'
        ? Math.min(effectiveLevel, 2)
        : Math.min(cappedLevel - 1, 2);
    const operation = operations[Math.max(0, random(0, maxOpIndex))];

    if (operation === '*') {
      const multMax = Math.min(12, Math.max(4, effectiveLevel + 2));
      a = random(1, multMax);
      b = random(1, multMax);
      answer = a * b;
      question = `${a} × ${b}`;
    } else if (operation === '-') {
      const maxNum = Math.min(80, Math.max(8, effectiveLevel * 7));
      const n1 = random(1, maxNum);
      const n2 = random(1, maxNum);
      a = Math.max(n1, n2);
      b = Math.min(n1, n2);
      answer = a - b;
      question = `${a} - ${b}`;
    } else {
      const maxNum = Math.min(80, Math.max(6, effectiveLevel * 7));
      a = random(1, maxNum);
      b = random(1, maxNum);
      answer = a + b;
      question = `${a} + ${b}`;
    }
  }

  const optionCount = difficulty === 'easy' ? 3 : 4;
  const spread = difficulty === 'easy' ? 3 : difficulty === 'hard' ? 10 : 6;
  const options: number[] = [answer];
  let attempts = 0;

  while (options.length < optionCount && attempts < 100) {
    attempts++;
    const delta = random(-spread, spread);
    const wrongAnswer = answer + delta;
    if (wrongAnswer !== answer && wrongAnswer >= 0 && !options.includes(wrongAnswer)) {
      options.push(wrongAnswer);
    }
  }

  let fallback = answer + 1;
  while (options.length < optionCount) {
    if (!options.includes(fallback)) {
      options.push(fallback);
    }
    fallback++;
  }

  return {
    question,
    answer,
    options: shuffle(options),
  };
};

export const formatTime = (seconds: number): string => {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

export const formatNumber = (num: number): string => {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
};

export const calculateStars = (score: number, maxScore: number): number => {
  if (maxScore <= 0) return 1;
  const percentage = (score / maxScore) * 100;
  if (percentage >= 90) return 3;
  if (percentage >= 70) return 2;
  return 1;
};
