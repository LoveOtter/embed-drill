import { describe, expect, it } from 'vitest';
import { checkFillText, gradeChoice } from '../engine/grading';
import type { Question } from '../types/question';

function makeQuestion(overrides: Partial<Question>): Question {
  return {
    id: 'test-01',
    paperId: '01',
    indexInPaper: 1,
    title: 'Test',
    type: 'single',
    difficulty: 2,
    domain: 'c_cpp',
    topicId: 't0',
    topicName: '控制流',
    subTags: ['C17'],
    stem: 'stem',
    stemImages: [],
    originalImages: [],
    shortAnswer: 'B',
    explanation: {
      conclusion: 'conclusion',
      derivation: 'derivation',
      pitfalls: 'pitfalls',
      followUp: 'followUp',
      keyPoints: [],
    },
    relatedIds: [],
    audit: { status: 'verified' },
    ...overrides,
  };
}

describe('gradeChoice', () => {
  it('grades single choice correct and wrong', () => {
    const q = makeQuestion({
      type: 'single',
      correctKeys: ['B'],
      options: [
        { key: 'A', text: 'a', analysis: 'no', verdict: 'wrong' },
        { key: 'B', text: 'b', analysis: 'yes', verdict: 'correct' },
      ],
    });
    expect(gradeChoice(q, ['B']).verdict).toBe('correct');
    expect(gradeChoice(q, ['A']).verdict).toBe('wrong');
  });

  it('grades multi choice exact vs partial vs wrong', () => {
    const q = makeQuestion({
      type: 'multi',
      correctKeys: ['B', 'C'],
      options: [
        { key: 'A', text: 'a', analysis: 'no', verdict: 'wrong' },
        { key: 'B', text: 'b', analysis: 'yes', verdict: 'correct' },
        { key: 'C', text: 'c', analysis: 'yes', verdict: 'correct' },
      ],
    });
    expect(gradeChoice(q, ['C', 'B']).verdict).toBe('correct');
    expect(gradeChoice(q, ['B']).verdict).toBe('wrong');
    expect(gradeChoice(q, ['B', 'C', 'A']).verdict).toBe('wrong');
  });

  it('returns acceptable for dual-key alternative (e.g. 11-03)', () => {
    const q = makeQuestion({
      id: '11-03',
      type: 'single',
      correctKeys: ['C'],
      acceptableKeys: ['B'],
      controversy: { kind: 'dual_key', note: 'B also valid' },
    });
    expect(gradeChoice(q, ['B']).verdict).toBe('acceptable');
    expect(gradeChoice(q, ['C']).verdict).toBe('correct');
    expect(gradeChoice(q, ['A']).verdict).toBe('wrong');
  });

  it('returns controversy_info without crashing on no-valid-option UB question (24-11)', () => {
    const q = makeQuestion({
      id: '24-11',
      type: 'single',
      correctKeys: [],
      controversy: { kind: 'no_valid_option', note: 'UB in C17' },
    });
    const res = gradeChoice(q, ['A']);
    expect(res.verdict).toBe('controversy_info');
    expect(res.shouldAddWrongBook).toBe(false);
  });

  it('returns survey verdict for open personal experience questions (01-01)', () => {
    const q = makeQuestion({ id: '01-01', type: 'survey', correctKeys: [] });
    const res = gradeChoice(q, ['A', 'D']);
    expect(res.verdict).toBe('survey');
    expect(res.shouldAddWrongBook).toBe(false);
  });
});

describe('checkFillText', () => {
  it('normalizes whitespace, case, hex prefix, and unicode minus', () => {
    const q = makeQuestion({
      type: 'fill',
      acceptedTextAnswers: ['0x18', '24', '-3'],
    });
    expect(checkFillText(q, ' 0X18 ').matched).toBe(true);
    expect(checkFillText(q, '−3').matched).toBe(true);
    expect(checkFillText(q, '25').matched).toBe(false);
  });

  it('returns hasAutoKey=false when question has no deterministic acceptedTextAnswers', () => {
    const q = makeQuestion({ type: 'short_answer' });
    expect(checkFillText(q, 'anything').hasAutoKey).toBe(false);
  });
});
