import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { BankProvider, buildBankData } from '../hooks/useBank';
import { ProgressProvider } from '../hooks/useProgress';
import { PracticePage } from '../pages/PracticePage';
import { EMPTY_SNAPSHOT, type ProgressStore } from '../storage/ProgressStore';
import type { AuditReport, PaperMeta, Question, TopicMeta } from '../types/question';

const memStore: ProgressStore = {
  async loadSnapshot() {
    return structuredClone(EMPTY_SNAPSHOT);
  },
  async saveSnapshot() {},
  async saveQuestionProgress(p) {
    return { ...EMPTY_SNAPSHOT, progress: { [p.questionId]: p } };
  },
  async appendExamRecord(r) {
    return { ...EMPTY_SNAPSHOT, examHistory: [r] };
  },
  async updatePreferences(patch) {
    return { ...EMPTY_SNAPSHOT, preferences: { ...EMPTY_SNAPSHOT.preferences, ...patch } };
  },
  async clearAll() {
    return structuredClone(EMPTY_SNAPSHOT);
  },
};

const sampleQ: Question = {
  id: '08-01',
  paperId: '08',
  indexInPaper: 1,
  title: '自增与求值顺序',
  type: 'single',
  difficulty: 3,
  domain: 'c_cpp',
  topicId: 't0',
  topicName: '控制流',
  subTags: ['C++17', '左值'],
  stem: '判断四个表达式中不正确的是？',
  stemImages: [],
  originalImages: [],
  options: [
    { key: 'A', text: '`(a++) += a`', analysis: '后置自增不是左值', verdict: 'correct' },
    { key: 'B', text: '`a += (a++)`', analysis: 'C++17 合法', verdict: 'wrong' },
  ],
  correctKeys: ['A'],
  shortAnswer: '按 C++17 选 A',
  explanation: {
    conclusion: '按 C++17 选 A。',
    derivation: '推导过程。',
    pitfalls: 'C17 下无解。',
    followUp: '追问。',
    keyPoints: [],
  },
  relatedIds: [],
  audit: { status: 'verified' },
};

const mockBank = buildBankData(
  [sampleQ],
  [{ id: '08', code: 'P08', fullTitle: '第 08 套 C 与 C++ 程序分析', title: 'C 与 C++ 程序分析', questionCount: 1, mainTopics: ['控制流'] } as PaperMeta],
  [{ id: 't0', name: '控制流', domain: 'c_cpp', questionCount: 1, paperCount: 1 } as TopicMeta],
  { generatedAt: '', totalQuestions: 1, totalPapers: 1, totalImages: 0, counts: { fixed: 0, expanded: 0, verified: 1, controversy: 0 }, conventions: [], gaps: [], items: [] } as AuditReport
);

describe('PracticePage', () => {
  it('renders friendly not-found view for non-existent deep-link ID #/q/99-99 (Review Focus #5)', () => {
    render(
      <BankProvider data={mockBank}>
        <ProgressProvider store={memStore}>
          <MemoryRouter initialEntries={['/q/99-99']}>
            <Routes>
              <Route path="/q/:questionId" element={<PracticePage mode="single" />} />
            </Routes>
          </MemoryRouter>
        </ProgressProvider>
      </BankProvider>
    );
    expect(screen.getByText(/未找到该题目/)).toBeInTheDocument();
  });

  it('renders valid deep-link question #/q/08-01', () => {
    render(
      <BankProvider data={mockBank}>
        <ProgressProvider store={memStore}>
          <MemoryRouter initialEntries={['/q/08-01']}>
            <Routes>
              <Route path="/q/:questionId" element={<PracticePage mode="single" />} />
            </Routes>
          </MemoryRouter>
        </ProgressProvider>
      </BankProvider>
    );
    expect(screen.getByText(/自增与求值顺序/)).toBeInTheDocument();
  });
});
