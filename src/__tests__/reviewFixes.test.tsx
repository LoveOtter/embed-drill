import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { computeDomainScores } from '../engine/examGenerator';
import { BankProvider, buildBankData } from '../hooks/useBank';
import { ProgressProvider } from '../hooks/useProgress';
import { ExamPage } from '../pages/ExamPage';
import { PracticePage } from '../pages/PracticePage';
import { ReviewPage } from '../pages/ReviewPage';
import { EMPTY_SNAPSHOT, type ProgressStore } from '../storage/ProgressStore';
import { decodeSyncCode, encodeSyncCode, mergeSnapshots, parseJsonBackup } from '../storage/syncCodec';
import type { AuditReport, PaperMeta, Question, TopicMeta, UserProgressSnapshot } from '../types/question';

function createMemStore(initial?: UserProgressSnapshot): {
  store: ProgressStore;
  getSnap: () => UserProgressSnapshot;
} {
  let snap: UserProgressSnapshot = structuredClone(initial ?? EMPTY_SNAPSHOT);
  return {
    getSnap: () => snap,
    store: {
      async loadSnapshot() {
        return snap;
      },
      async saveSnapshot(s) {
        snap = s;
      },
      async saveQuestionProgress(p) {
        snap = { ...snap, progress: { ...snap.progress, [p.questionId]: p } };
        return snap;
      },
      async appendExamRecord(r) {
        const idx = snap.examHistory.findIndex((e) => e.id === r.id);
        const nextHistory =
          idx >= 0
            ? snap.examHistory.map((e, i) => (i === idx ? r : e))
            : [r, ...snap.examHistory].slice(0, 50);
        snap = { ...snap, examHistory: nextHistory };
        return snap;
      },
      async updatePreferences(patch) {
        snap = { ...snap, preferences: { ...snap.preferences, ...patch } };
        return snap;
      },
      async clearAll() {
        snap = structuredClone(EMPTY_SNAPSHOT);
        return snap;
      },
    },
  };
}

function makeChoiceQ(id: string, topicId: string, topicName: string): Question {
  return {
    id,
    paperId: '08',
    indexInPaper: Number(id.split('-')[1]),
    title: `Title ${id}`,
    type: 'single',
    difficulty: 2,
    domain: 'c_cpp',
    topicId,
    topicName,
    subTags: ['C17'],
    stem: `Stem for ${id}`,
    stemImages: [],
    originalImages: [],
    options: [
      { key: 'A', text: 'Option A', analysis: 'correct', verdict: 'correct' },
      { key: 'B', text: 'Option B', analysis: 'wrong', verdict: 'wrong' },
    ],
    correctKeys: ['A'],
    shortAnswer: 'A',
    explanation: {
      conclusion: `Conclusion for ${id}`,
      derivation: 'Derivation text',
      pitfalls: 'Pitfalls text',
      followUp: 'FollowUp text',
      keyPoints: [],
    },
    relatedIds: [],
    audit: { status: 'verified' },
  };
}

const q1 = makeChoiceQ('08-01', 't0', '控制流');
const q2 = makeChoiceQ('08-02', 't1', '指针');
const qSurvey: Question = {
  ...makeChoiceQ('01-01', 't7', '工程实践'),
  paperId: '01',
  domain: 'engineering',
  type: 'survey',
  correctKeys: [],
};

const mockBank = buildBankData(
  [q1, q2, qSurvey],
  [{ id: '08', code: 'P08', fullTitle: '第 08 套', title: '测试卷', questionCount: 2, mainTopics: ['控制流'] } as PaperMeta],
  [
    { id: 't0', name: '控制流', domain: 'c_cpp', questionCount: 1, paperCount: 1 } as TopicMeta,
    { id: 't1', name: '指针', domain: 'c_cpp', questionCount: 1, paperCount: 1 } as TopicMeta,
  ],
  { generatedAt: '', totalQuestions: 3, totalPapers: 1, totalImages: 0, counts: { fixed: 0, expanded: 0, verified: 3, controversy: 0 }, conventions: [], gaps: [], items: [] } as AuditReport
);

describe('Final Review Critical & Important Fixes', () => {
  it('Critical #1: answering a due review question does NOT evict it mid-session or hide its explanation', async () => {
    const past = Date.now() - 3600_000;
    const { store } = createMemStore({
      ...EMPTY_SNAPSHOT,
      progress: {
        '08-01': {
          questionId: '08-01',
          mastery: 'unknown',
          attempts: 1,
          correctCount: 0,
          streak: 0,
          inWrongBook: true,
          bookmarked: false,
          lastPracticedAt: past,
          nextReviewAt: past,
        },
        '08-02': {
          questionId: '08-02',
          mastery: 'unknown',
          attempts: 1,
          correctCount: 0,
          streak: 0,
          inWrongBook: true,
          bookmarked: false,
          lastPracticedAt: past,
          nextReviewAt: past,
        },
      },
    });

    render(
      <BankProvider data={mockBank}>
        <ProgressProvider store={store}>
          <MemoryRouter initialEntries={['/review/due']}>
            <Routes>
              <Route path="/review/:reviewType" element={<PracticePage mode="review" />} />
            </Routes>
          </MemoryRouter>
        </ProgressProvider>
      </BankProvider>
    );

    expect(await screen.findByText('Title 08-01')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Option A/ }));
    // Must stay on 08-01 and reveal its explanation rather than jumping/evicting
    expect(await screen.findByText(/Conclusion for 08-01/)).toBeInTheDocument();
    expect(screen.getByText('Title 08-01')).toBeInTheDocument();
  });

  it('Critical #2: ExamPage timeout submission uses latest user answers instead of stale empty closure', async () => {
    vi.useFakeTimers();
    try {
      const { store, getSnap } = createMemStore();
      render(
        <BankProvider data={mockBank}>
          <ProgressProvider store={store}>
            <MemoryRouter initialEntries={['/exam']}>
              <ExamPage />
            </MemoryRouter>
          </ProgressProvider>
        </BankProvider>
      );

      // Switch to paper mode (paper 08 has 2 single choice qs) and set 5 min
      fireEvent.click(screen.getByRole('button', { name: /26 套真卷原卷还原/ }));
      fireEvent.click(screen.getByRole('button', { name: /立即开考/ }));

      // Answer Q1 correctly (Option A)
      fireEvent.click(screen.getByRole('button', { name: /Option A/ }));

      // Advance timer all the way to timeout (35 min default for paper mode)
      await act(async () => {
        vi.advanceTimersByTime(36 * 60 * 1000);
      });

      expect(screen.getByText(/成绩诊断/)).toBeInTheDocument();
      const hist = getSnap().examHistory;
      expect(hist.length).toBeGreaterThanOrEqual(1);
      expect(hist[0].objectiveCorrect).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('Important #2a: parseJsonBackup rejects malformed progress array or null progress entries', () => {
    expect(parseJsonBackup('{"version":1,"progress":[]}').ok).toBe(false);
    expect(parseJsonBackup('{"version":1,"progress":{"08-01":null}}').ok).toBe(false);
    expect(parseJsonBackup('{"version":1,"progress":{"08-01":{"bad":1}}}').ok).toBe(false);
  });

  it('Important #2b: merging compact ED1 sync code preserves local preferences', () => {
    const local: UserProgressSnapshot = {
      ...EMPTY_SNAPSHOT,
      preferences: {
        instantGradeSingle: false,
        errataRepoUrl: 'https://github.com/org/repo',
      },
    };
    const code = encodeSyncCode({
      ...EMPTY_SNAPSHOT,
      progress: {
        '08-01': {
          questionId: '08-01',
          mastery: 'mastered',
          attempts: 1,
          correctCount: 1,
          streak: 1,
          inWrongBook: false,
          bookmarked: true,
          lastPracticedAt: 1735000000000,
          nextReviewAt: 1735604800000,
        },
      },
    });
    const decoded = decodeSyncCode(code);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      const merged = mergeSnapshots(local, decoded.snapshot);
      expect(merged.preferences.instantGradeSingle).toBe(false);
      expect(merged.preferences.errataRepoUrl).toBe('https://github.com/org/repo');
    }
  });

  it('Important #4: ReviewPage passes topic filter query param and PracticePage respects it', async () => {
    const past = Date.now() - 3600_000;
    const { store } = createMemStore({
      ...EMPTY_SNAPSHOT,
      progress: {
        '08-01': {
          questionId: '08-01',
          mastery: 'unknown',
          attempts: 1,
          correctCount: 0,
          streak: 0,
          inWrongBook: true,
          bookmarked: false,
          lastPracticedAt: past,
          nextReviewAt: past,
        },
        '08-02': {
          questionId: '08-02',
          mastery: 'unknown',
          attempts: 1,
          correctCount: 0,
          streak: 0,
          inWrongBook: true,
          bookmarked: false,
          lastPracticedAt: past,
          nextReviewAt: past,
        },
      },
    });

    render(
      <BankProvider data={mockBank}>
        <ProgressProvider store={store}>
          <MemoryRouter initialEntries={['/review']}>
            <Routes>
              <Route path="/review" element={<ReviewPage />} />
              <Route path="/review/:reviewType" element={<PracticePage mode="review" />} />
            </Routes>
          </MemoryRouter>
        </ProgressProvider>
      </BankProvider>
    );

    const select = await screen.findByRole('combobox');
    fireEvent.change(select, { target: { value: 't1' } });
    const startLink = screen.getByRole('link', { name: /开始连续复习（1 题）/ });
    expect(startLink.getAttribute('href')).toContain('topic=t1');
    fireEvent.click(startLink);

    await waitFor(() => {
      expect(screen.getByText('Title 08-02')).toBeInTheDocument();
      expect(screen.getByText('1 / 1')).toBeInTheDocument();
    });
  });

  it('Important #5: computeDomainScores excludes survey questions from denominator', () => {
    const scores = computeDomainScores([q1, qSurvey], { '08-01': 1 });
    expect(scores.c_cpp).toEqual({ earned: 1, total: 1 });
    expect(scores.engineering).toEqual({ earned: 0, total: 0 });
  });
});
