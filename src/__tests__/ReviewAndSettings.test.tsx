import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { BankProvider, buildBankData } from '../hooks/useBank';
import { ProgressProvider } from '../hooks/useProgress';
import { ReviewPage } from '../pages/ReviewPage';
import { SettingsPage } from '../pages/SettingsPage';
import { EMPTY_SNAPSHOT, type ProgressStore } from '../storage/ProgressStore';
import type { AuditReport, PaperMeta, TopicMeta, UserProgressSnapshot } from '../types/question';

function createStore(initial?: UserProgressSnapshot): ProgressStore {
  let snap: UserProgressSnapshot = structuredClone(initial ?? EMPTY_SNAPSHOT);
  return {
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
      snap = { ...snap, examHistory: [r, ...snap.examHistory] };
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
  };
}

const emptyBank = buildBankData(
  [],
  [] as PaperMeta[],
  [] as TopicMeta[],
  { generatedAt: '', totalQuestions: 0, totalPapers: 0, totalImages: 0, counts: { fixed: 0, expanded: 0, verified: 0, controversy: 0 }, conventions: [], gaps: [], items: [] } as AuditReport
);

describe('ReviewPage & SettingsPage', () => {
  it('shows actionable empty state when due review queue is empty (Review Focus #4)', async () => {
    render(
      <BankProvider data={emptyBank}>
        <ProgressProvider store={createStore()}>
          <MemoryRouter>
            <ReviewPage />
          </MemoryRouter>
        </ProgressProvider>
      </BankProvider>
    );
    expect(await screen.findByText(/暂无待复习题目/)).toBeInTheDocument();
  });

  it('shows inline error on corrupted sync code without wiping existing progress (Review Focus #1)', async () => {
    const initial: UserProgressSnapshot = {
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
          lastPracticedAt: Date.now(),
          nextReviewAt: Date.now() + 86400000,
        },
      },
    };
    const store = createStore(initial);
    render(
      <BankProvider data={emptyBank}>
        <ProgressProvider store={store}>
          <MemoryRouter>
            <SettingsPage />
          </MemoryRouter>
        </ProgressProvider>
      </BankProvider>
    );

    const textarea = await screen.findByPlaceholderText(/粘贴 ED1: 开头的同步码/);
    fireEvent.change(textarea, { target: { value: 'ED1:corrupted!!!' } });
    fireEvent.click(screen.getByRole('button', { name: /恢复同步码/ }));

    expect(await screen.findByText(/无法解析|非法字符|无效/)).toBeInTheDocument();
    const after = await store.loadSnapshot();
    expect(after.progress['08-01'].mastery).toBe('mastered');
  });
});
