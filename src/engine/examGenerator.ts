import type { DomainId, Question, QuestionProgress } from '../types/question';

export type ExamMode = 'paper' | 'comprehensive' | 'weak_spot';

export interface ExamOptions {
  paperId?: string;
  count?: number;
  durationSec?: number;
  seed?: number;
}

export interface GeneratedExam {
  mode: ExamMode;
  title: string;
  questionIds: string[];
  durationSec: number;
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateExam(
  mode: ExamMode,
  questions: Question[],
  progress: Record<string, QuestionProgress>,
  opts: ExamOptions = {}
): GeneratedExam {
  const seed = opts.seed ?? Date.now();

  if (mode === 'paper') {
    const pid = opts.paperId ?? '08';
    const paperQs = questions
      .filter((q) => q.paperId === pid)
      .sort((a, b) => a.indexInPaper - b.indexInPaper);
    const defaultSec = Math.max(10 * 60, Math.min(90 * 60, paperQs.length * 150));
    return {
      mode,
      title: `第 ${pid} 套真卷限时模拟`,
      questionIds: paperQs.map((q) => q.id),
      durationSec: opts.durationSec ?? defaultSec,
    };
  }

  const eligible = questions.filter((q) => q.type !== 'survey');

  if (mode === 'comprehensive') {
    const target = Math.min(opts.count ?? 20, eligible.length);
    const picked = new Set<string>();
    const result: string[] = [];

    const addFrom = (pool: Question[], limit: number) => {
      for (const q of seededShuffle(pool, seed + result.length)) {
        if (result.length >= target || limit <= 0) break;
        if (!picked.has(q.id)) {
          picked.add(q.id);
          result.push(q.id);
          limit--;
        }
      }
    };

    // Weighted mix matching real embedded written exams
    const ratio = target / 20;
    addFrom(eligible.filter((q) => q.domain === 'c_cpp' && q.type !== 'coding'), Math.round(11 * ratio));
    addFrom(eligible.filter((q) => q.domain === 'embedded'), Math.round(4 * ratio));
    addFrom(eligible.filter((q) => q.domain === 'hardware'), Math.round(2 * ratio));
    addFrom(eligible.filter((q) => q.domain === 'rtos_algo' && q.type !== 'coding'), Math.round(1 * ratio));
    addFrom(eligible.filter((q) => q.type === 'coding'), Math.round(2 * ratio));
    // Backfill if rounding or small pools left slots
    addFrom(eligible, target - result.length);

    return {
      mode,
      title: `大厂嵌入式综合模拟（${result.length} 题）`,
      questionIds: result,
      durationSec: opts.durationSec ?? Math.max(15 * 60, result.length * 135),
    };
  }

  // weak_spot mode: wrong book -> unknown/fuzzy -> unseen -> oldest practiced
  const target = Math.min(opts.count ?? 15, eligible.length);
  const tier1 = eligible.filter((q) => progress[q.id]?.inWrongBook || progress[q.id]?.mastery === 'unknown');
  const tier2 = eligible.filter((q) => !progress[q.id]?.inWrongBook && progress[q.id]?.mastery === 'fuzzy');
  const tier3 = eligible.filter((q) => !progress[q.id] || progress[q.id].attempts === 0);
  const tier4 = eligible.filter((q) => progress[q.id]?.mastery === 'mastered');

  const picked = new Set<string>();
  const result: string[] = [];
  for (const [idx, tier] of [tier1, tier2, tier3, tier4].entries()) {
    for (const q of seededShuffle(tier, seed + idx * 31)) {
      if (result.length >= target) break;
      if (!picked.has(q.id)) {
        picked.add(q.id);
        result.push(q.id);
      }
    }
  }

  return {
    mode,
    title: `薄弱项靶向突击（${result.length} 题）`,
    questionIds: result,
    durationSec: opts.durationSec ?? Math.max(15 * 60, result.length * 120),
  };
}

export function computeDomainScores(
  questions: Question[],
  earnedById: Record<string, number>
): Record<DomainId, { earned: number; total: number }> {
  const scores: Record<DomainId, { earned: number; total: number }> = {
    c_cpp: { earned: 0, total: 0 },
    embedded: { earned: 0, total: 0 },
    hardware: { earned: 0, total: 0 },
    rtos_algo: { earned: 0, total: 0 },
    engineering: { earned: 0, total: 0 },
  };
  for (const q of questions) {
    if (q.type === 'survey') continue;
    scores[q.domain].total += 1;
    scores[q.domain].earned += earnedById[q.id] ?? 0;
  }
  return scores;
}
