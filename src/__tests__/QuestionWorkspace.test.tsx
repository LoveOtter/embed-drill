import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QuestionWorkspace } from '../components/QuestionWorkspace';
import { ProgressProvider } from '../hooks/useProgress';
import { EMPTY_SNAPSHOT, type ProgressStore } from '../storage/ProgressStore';
import type { Question, UserProgressSnapshot } from '../types/question';

function createMemoryStore(): ProgressStore {
  let snap: UserProgressSnapshot = structuredClone(EMPTY_SNAPSHOT);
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

const singleQ: Question = {
  id: '01-05',
  paperId: '01',
  indexInPaper: 5,
  title: '易变访问',
  type: 'single',
  difficulty: 2,
  domain: 'c_cpp',
  topicId: 't3',
  topicName: '限定符',
  subTags: ['volatile'],
  stem: '变量经常读写，哪个修饰词可保障正常访问？',
  stemImages: [],
  originalImages: ['exam-images/01-05.webp'],
  options: [
    { key: 'A', text: 'const', analysis: '限制通过该左值写入', verdict: 'wrong' },
    { key: 'B', text: 'volatile', analysis: '阻止编译器优化掉实际内存访问', verdict: 'correct' },
  ],
  correctKeys: ['B'],
  shortAnswer: '选 B（volatile）',
  explanation: {
    conclusion: '选 B，前提是变量会被硬件寄存器或 ISR 异步改写。',
    derivation: '硬件状态寄存器在两次循环读取间可能变化，volatile 禁止寄存器缓存。',
    pitfalls: 'volatile 不保证原子性，多核/多线程仍需互斥或原子操作。',
    followUp: 'const volatile 在只读硬件状态寄存器中如何组合使用？',
    keyPoints: [],
  },
  relatedIds: [],
  audit: { status: 'verified', summary: '核验通过' },
};

const ubQ: Question = {
  ...singleQ,
  id: '24-11',
  paperId: '24',
  title: '宏副作用',
  correctKeys: [],
  controversy: { kind: 'no_valid_option', note: 'C17 未定义行为，无标准正确项。' },
  options: [
    { key: 'A', text: '12', analysis: '依赖特定求值顺序', verdict: 'wrong' },
    { key: 'B', text: '16', analysis: '依赖特定求值顺序', verdict: 'wrong' },
  ],
};

const codingQ: Question = {
  ...singleQ,
  id: '01-17',
  title: '原地反转',
  type: 'coding',
  options: undefined,
  correctKeys: undefined,
  stem: '不使用额外数组，实现 C 字符串原地反转函数。',
  shortAnswer: '双指针首尾交换，先判空再计算长度。',
  explanation: {
    conclusion: '双指针 `l`、`r` 向中间逼近交换字符，时间 $O(n)$、空间 $O(1)$。',
    derivation: '先判空 `if (!s) return;`，再用 `strlen` 定位末尾字符。',
    pitfalls: '空串 `""` 时 `strlen(s) - 1` 若用 `size_t` 会无符号下溢！',
    followUp: 'UTF-8 多字节字符如何安全反转？',
    referenceCode: 'void reverse_str(char *s) {\n    if (!s) return;\n}',
    keyPoints: ['判空指针与空字符串避免 size_t 下溢', '双指针原地交换且不越界'],
  },
};

describe('QuestionWorkspace', () => {
  it('grades single choice on click and reveals 4-part explanation', async () => {
    render(
      <ProgressProvider store={createMemoryStore()}>
        <QuestionWorkspace question={singleQ} />
      </ProgressProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: /volatile/i }));
    expect(await screen.findByText(/回答正确/)).toBeInTheDocument();
    expect(screen.getByText(/核心结论/)).toBeInTheDocument();
    expect(screen.getByText(/常见踩坑/)).toBeInTheDocument();
  });

  it('shows controversy notice instead of wrong penalty on no-valid-option UB question (Review Focus #2)', async () => {
    render(
      <ProgressProvider store={createMemoryStore()}>
        <QuestionWorkspace question={ubQ} />
      </ProgressProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: /12/ }));
    const matches = await screen.findAllByText(/C17 未定义行为，无标准正确项/);
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/回答错误/)).toBeNull();
  });

  it('ignores J/K/Space shortcuts while typing inside code scratchpad (Review Focus #3)', async () => {
    const onNext = vi.fn();
    const onPrev = vi.fn();
    const { container } = render(
      <ProgressProvider store={createMemoryStore()}>
        <QuestionWorkspace question={codingQ} onNext={onNext} onPrev={onPrev} />
      </ProgressProvider>
    );
    const editor = screen.getByPlaceholderText(/在此编写你的 C\/C\+\+ 参考实现/);
    editor.focus();
    fireEvent.keyDown(editor, { key: 'k' });
    fireEvent.keyDown(editor, { key: 'j' });
    fireEvent.keyDown(editor, { key: ' ' });
    expect(onNext).not.toHaveBeenCalled();
    expect(onPrev).not.toHaveBeenCalled();

    // Clicking reveal opens checklist + reference code
    fireEvent.click(screen.getByRole('button', { name: /揭晓解析/ }));
    expect(await screen.findByText(/得分要点自评/)).toBeInTheDocument();
    expect(container.textContent).toContain('void reverse_str');
  });
});
