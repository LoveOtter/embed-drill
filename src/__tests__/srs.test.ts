import { describe, expect, it } from 'vitest';
import { isDueForReview, scheduleNextReview } from '../engine/srs';

const DAY = 24 * 60 * 60 * 1000;

describe('SRS scheduler', () => {
  const now = new Date('2026-12-24T00:00:00Z').getTime();

  it('puts unknown rating into wrong book with 1-day interval', () => {
    const p = scheduleNextReview(undefined, 'unknown', now);
    expect(p.mastery).toBe('unknown');
    expect(p.inWrongBook).toBe(true);
    expect(p.streak).toBe(0);
    expect(p.nextReviewAt).toBe(now + 1 * DAY);
    expect(isDueForReview(p, now + 1 * DAY + 1000)).toBe(true);
    expect(isDueForReview(p, now + 12 * 3600 * 1000)).toBe(false);
  });

  it('schedules fuzzy rating at 3 days', () => {
    const p = scheduleNextReview(undefined, 'fuzzy', now);
    expect(p.mastery).toBe('fuzzy');
    expect(p.nextReviewAt).toBe(now + 3 * DAY);
  });

  it('ladders mastered intervals 7d -> 14d -> 30d and clears wrong book after 2 consecutive mastered', () => {
    const wrong = scheduleNextReview(undefined, 'unknown', now);
    expect(wrong.inWrongBook).toBe(true);

    const m1 = scheduleNextReview(wrong, 'mastered', now + DAY);
    expect(m1.streak).toBe(1);
    expect(m1.nextReviewAt).toBe(now + DAY + 7 * DAY);
    expect(m1.inWrongBook).toBe(true); // needs 2 consecutive mastered to clear

    const m2 = scheduleNextReview(m1, 'mastered', now + 8 * DAY);
    expect(m2.streak).toBe(2);
    expect(m2.nextReviewAt).toBe(now + 8 * DAY + 14 * DAY);
    expect(m2.inWrongBook).toBe(false);

    const m3 = scheduleNextReview(m2, 'mastered', now + 22 * DAY);
    expect(m3.streak).toBe(3);
    expect(m3.nextReviewAt).toBe(now + 22 * DAY + 30 * DAY);
  });
});
