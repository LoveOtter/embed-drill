import { describe, expect, it } from 'vitest';
import { generateExam } from '../engine/examGenerator';
import type { DomainId, Question, QuestionType } from '../types/question';

function mockPool(): Question[] {
  const domains: DomainId[] = ['c_cpp', 'embedded', 'hardware', 'rtos_algo', 'engineering'];
  const types: QuestionType[] = ['single', 'fill', 'code_output', 'coding', 'circuit', 'short_answer'];
  const list: Question[] = [];
  for (let i = 1; i <= 40; i++) {
    const paperId = i <= 10 ? '08' : i <= 20 ? '13' : '24';
    list.push({
      id: `${paperId}-${String(i).padStart(2, '0')}`,
      paperId,
      indexInPaper: i,
      title: `Q${i}`,
      type: i === 1 ? 'survey' : types[i % types.length],
      difficulty: ((i % 3) + 1) as 1 | 2 | 3,
      domain: domains[i % domains.length],
      topicId: `t${i % 10}`,
      topicName: `Topic${i % 10}`,
      subTags: [],
      stem: `Stem ${i}`,
      stemImages: [],
      originalImages: [],
      shortAnswer: 'ans',
      explanation: { conclusion: 'c', derivation: 'd', pitfalls: 'p', followUp: 'f', keyPoints: ['k1', 'k2'] },
      relatedIds: [],
      audit: { status: 'verified' },
    });
  }
  return list;
}

describe('generateExam', () => {
  const pool = mockPool();

  it('paper mode preserves exact paper questions in order', () => {
    const exam = generateExam('paper', pool, {}, { paperId: '13' });
    expect(exam.questionIds.length).toBe(10);
    expect(exam.questionIds[0]).toBe('13-11');
  });

  it('comprehensive mode selects 20 unique non-survey questions', () => {
    const exam = generateExam('comprehensive', pool, {}, { count: 20 });
    expect(exam.questionIds.length).toBe(20);
    expect(new Set(exam.questionIds).size).toBe(20);
    expect(exam.questionIds).not.toContain('08-01'); // survey excluded
  });

  it('weak_spot mode with zero prior attempts backfills 15 unique questions without crashing (Review Focus #4)', () => {
    const exam = generateExam('weak_spot', pool, {}, { count: 15 });
    expect(exam.questionIds.length).toBe(15);
    expect(new Set(exam.questionIds).size).toBe(15);
  });

  it('weak_spot mode prioritizes wrong-book and fuzzy questions first', () => {
    const progress = {
      '13-12': {
        questionId: '13-12',
        mastery: 'unknown' as const,
        attempts: 1,
        correctCount: 0,
        streak: 0,
        inWrongBook: true,
        bookmarked: false,
        lastPracticedAt: Date.now(),
        nextReviewAt: Date.now(),
      },
      '24-25': {
        questionId: '24-25',
        mastery: 'fuzzy' as const,
        attempts: 1,
        correctCount: 0,
        streak: 0,
        inWrongBook: false,
        bookmarked: false,
        lastPracticedAt: Date.now(),
        nextReviewAt: Date.now(),
      },
    };
    const exam = generateExam('weak_spot', pool, progress, { count: 15 });
    expect(exam.questionIds).toContain('13-12');
    expect(exam.questionIds).toContain('24-25');
  });
});
