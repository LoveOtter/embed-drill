import { describe, expect, it } from 'vitest';
import { decodeSyncCode, encodeSyncCode, parseJsonBackup } from '../storage/syncCodec';
import type { UserProgressSnapshot } from '../types/question';

const sampleSnapshot: UserProgressSnapshot = {
  version: 1,
  updatedAt: 1735000000000,
  progress: {
    '08-01': {
      questionId: '08-01',
      mastery: 'mastered',
      attempts: 2,
      correctCount: 2,
      streak: 2,
      inWrongBook: false,
      bookmarked: true,
      lastChoice: ['A'],
      note: 'C++17 right-to-left',
      lastPracticedAt: 1735000000000,
      nextReviewAt: 1735604800000,
    },
    '24-11': {
      questionId: '24-11',
      mastery: 'unknown',
      attempts: 1,
      correctCount: 0,
      streak: 0,
      inWrongBook: true,
      bookmarked: false,
      lastPracticedAt: 1735000000000,
      nextReviewAt: 1735086400000,
    },
  },
  examHistory: [],
  preferences: {
    instantGradeSingle: true,
    errataRepoUrl: '',
  },
};

describe('syncCodec', () => {
  it('round-trips compact sync code preserving mastery, wrong book, and bookmarks', () => {
    const code = encodeSyncCode(sampleSnapshot);
    expect(code.startsWith('ED1:')).toBe(true);
    const decoded = decodeSyncCode(code);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.snapshot.progress['08-01'].mastery).toBe('mastered');
      expect(decoded.snapshot.progress['08-01'].bookmarked).toBe(true);
      expect(decoded.snapshot.progress['24-11'].inWrongBook).toBe(true);
    }
  });

  it('rejects truncated or corrupted sync code without throwing (Review Focus #1)', () => {
    const bad1 = decodeSyncCode('ED1:corrupted!!!invalid');
    expect(bad1.ok).toBe(false);
    const bad2 = decodeSyncCode('');
    expect(bad2.ok).toBe(false);
    const code = encodeSyncCode(sampleSnapshot);
    const bad3 = decodeSyncCode(code.slice(0, Math.floor(code.length / 2)));
    expect(bad3.ok).toBe(false);
  });

  it('rejects malformed JSON backup without throwing (Review Focus #1)', () => {
    expect(parseJsonBackup('{bad json').ok).toBe(false);
    expect(parseJsonBackup('{"version": 999}').ok).toBe(false);
    const ok = parseJsonBackup(JSON.stringify(sampleSnapshot));
    expect(ok.ok).toBe(true);
  });
});
