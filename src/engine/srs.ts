import type { MasteryLevel, QuestionProgress } from '../types/question';

const DAY_MS = 24 * 60 * 60 * 1000;
const MASTERED_LADDER_DAYS = [7, 14, 30];

export function scheduleNextReview(
  prev: QuestionProgress | undefined,
  rating: MasteryLevel,
  nowMs: number = Date.now(),
  extra?: Partial<QuestionProgress>
): QuestionProgress {
  const base: QuestionProgress = prev ?? {
    questionId: extra?.questionId ?? '',
    mastery: rating,
    attempts: 0,
    correctCount: 0,
    streak: 0,
    inWrongBook: false,
    bookmarked: false,
    lastPracticedAt: nowMs,
    nextReviewAt: nowMs,
  };

  let streak = base.streak;
  let inWrongBook = base.inWrongBook;
  let intervalDays = 1;
  let correctCount = base.correctCount;

  if (rating === 'unknown') {
    streak = 0;
    inWrongBook = true;
    intervalDays = 1;
  } else if (rating === 'fuzzy') {
    streak = 0;
    intervalDays = 3;
  } else {
    streak = base.streak + 1;
    correctCount += 1;
    const idx = Math.min(streak - 1, MASTERED_LADDER_DAYS.length - 1);
    intervalDays = MASTERED_LADDER_DAYS[idx];
    if (streak >= 2) {
      inWrongBook = false;
    }
  }

  return {
    ...base,
    ...extra,
    mastery: rating,
    attempts: base.attempts + 1,
    correctCount,
    streak,
    inWrongBook: extra?.inWrongBook !== undefined ? extra.inWrongBook : inWrongBook,
    lastPracticedAt: nowMs,
    nextReviewAt: nowMs + intervalDays * DAY_MS,
  };
}

export function isDueForReview(progress: QuestionProgress, nowMs: number = Date.now()): boolean {
  if (progress.attempts === 0 && !progress.inWrongBook) {
    return false;
  }
  return progress.nextReviewAt <= nowMs;
}
