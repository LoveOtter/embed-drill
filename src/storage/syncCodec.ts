import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import type { MasteryLevel, QuestionProgress, UserProgressSnapshot } from '../types/question';
import { EMPTY_SNAPSHOT } from './ProgressStore';

const PREFIX = 'ED1:';

type CompactEntry = [
  string, // questionId
  0 | 1 | 2, // mastery: 0=unknown, 1=fuzzy, 2=mastered
  number, // attempts
  number, // correctCount
  number, // streak
  0 | 1, // inWrongBook
  0 | 1, // bookmarked
  number, // lastPracticedAt (sec)
  number, // nextReviewAt (sec)
];

const MASTERY_TO_NUM: Record<MasteryLevel, 0 | 1 | 2> = {
  unknown: 0,
  fuzzy: 1,
  mastered: 2,
};
const NUM_TO_MASTERY: Record<number, MasteryLevel> = {
  0: 'unknown',
  1: 'fuzzy',
  2: 'mastered',
};

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(b64)) {
    throw new Error('同步码包含非法字符');
  }
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function encodeSyncCode(snapshot: UserProgressSnapshot): string {
  const entries: CompactEntry[] = Object.values(snapshot.progress).map((p) => [
    p.questionId,
    MASTERY_TO_NUM[p.mastery] ?? 0,
    p.attempts,
    p.correctCount,
    p.streak,
    p.inWrongBook ? 1 : 0,
    p.bookmarked ? 1 : 0,
    Math.floor((p.lastPracticedAt || 0) / 1000),
    Math.floor((p.nextReviewAt || 0) / 1000),
  ]);
  const payload = JSON.stringify({ v: 1, e: entries });
  const compressed = deflateSync(strToU8(payload), { level: 6 });
  return PREFIX + toBase64Url(compressed);
}

export type DecodeResult =
  | { ok: true; snapshot: UserProgressSnapshot }
  | { ok: false; error: string };

export function decodeSyncCode(raw: string): DecodeResult {
  const trimmed = raw.trim();
  if (!trimmed.startsWith(PREFIX) || trimmed.length <= PREFIX.length + 4) {
    return { ok: false, error: '无效的同步码格式（须以 ED1: 开头）' };
  }
  try {
    const bytes = fromBase64Url(trimmed.slice(PREFIX.length));
    const jsonStr = strFromU8(inflateSync(bytes));
    const parsed = JSON.parse(jsonStr) as { v?: number; e?: unknown };
    if (parsed.v !== 1 || !Array.isArray(parsed.e)) {
      return { ok: false, error: '同步码版本不受支持或结构损坏' };
    }
    const progress: Record<string, QuestionProgress> = {};
    for (const row of parsed.e) {
      if (!Array.isArray(row) || row.length < 9 || typeof row[0] !== 'string') {
        return { ok: false, error: '同步码条目格式损坏' };
      }
      const [qid, m, attempts, correctCount, streak, wrong, bm, lastSec, nextSec] = row as CompactEntry;
      progress[qid] = {
        questionId: qid,
        mastery: NUM_TO_MASTERY[m] ?? 'unknown',
        attempts: Number(attempts) || 0,
        correctCount: Number(correctCount) || 0,
        streak: Number(streak) || 0,
        inWrongBook: Boolean(wrong),
        bookmarked: Boolean(bm),
        lastPracticedAt: (Number(lastSec) || 0) * 1000,
        nextReviewAt: (Number(nextSec) || 0) * 1000,
      };
    }
    return {
      ok: true,
      snapshot: {
        ...EMPTY_SNAPSHOT,
        updatedAt: Date.now(),
        progress,
      },
    };
  } catch {
    return { ok: false, error: '同步码已截断或损坏，无法解析（现有进度未受影响）' };
  }
}

export function parseJsonBackup(raw: string): DecodeResult {
  try {
    const parsed = JSON.parse(raw) as Partial<UserProgressSnapshot>;
    if (!parsed || parsed.version !== 1 || typeof parsed.progress !== 'object' || parsed.progress === null) {
      return { ok: false, error: 'JSON 备份格式无效或版本号不匹配（需 version: 1）' };
    }
    return {
      ok: true,
      snapshot: {
        version: 1,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
        progress: parsed.progress as Record<string, QuestionProgress>,
        examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
        preferences: {
          ...EMPTY_SNAPSHOT.preferences,
          ...(parsed.preferences ?? {}),
        },
      },
    };
  } catch {
    return { ok: false, error: 'JSON 文件语法错误，无法导入（现有进度未受影响）' };
  }
}

export function mergeSnapshots(
  current: UserProgressSnapshot,
  incoming: UserProgressSnapshot
): UserProgressSnapshot {
  const mergedProgress: Record<string, QuestionProgress> = { ...current.progress };
  for (const [qid, inc] of Object.entries(incoming.progress)) {
    const cur = mergedProgress[qid];
    if (!cur) {
      mergedProgress[qid] = inc;
    } else {
      const winner = inc.lastPracticedAt >= cur.lastPracticedAt ? inc : cur;
      const other = winner === inc ? cur : inc;
      mergedProgress[qid] = {
        ...other,
        ...winner,
        bookmarked: cur.bookmarked || inc.bookmarked,
        note: winner.note || other.note,
        draftCode: winner.draftCode || other.draftCode,
      };
    }
  }
  const seenExam = new Set(current.examHistory.map((e) => e.id));
  const mergedExams = [
    ...current.examHistory,
    ...incoming.examHistory.filter((e) => !seenExam.has(e.id)),
  ]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 50);

  return {
    version: 1,
    updatedAt: Date.now(),
    progress: mergedProgress,
    examHistory: mergedExams,
    preferences: { ...current.preferences, ...incoming.preferences },
  };
}
