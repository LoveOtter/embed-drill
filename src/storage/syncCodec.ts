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
  | { ok: true; snapshot: UserProgressSnapshot; isCompact?: boolean }
  | { ok: false; error: string };

const COMPACT_PREFS_SENTINEL = '__COMPACT_NO_PREFS__';

function isValidProgressEntry(val: unknown): val is QuestionProgress {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const p = val as Record<string, unknown>;
  return (
    typeof p.questionId === 'string' &&
    p.questionId.length > 0 &&
    (p.mastery === 'unknown' || p.mastery === 'fuzzy' || p.mastery === 'mastered') &&
    typeof p.attempts === 'number' &&
    Number.isFinite(p.attempts)
  );
}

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
      isCompact: true,
      snapshot: {
        ...EMPTY_SNAPSHOT,
        updatedAt: Date.now(),
        progress,
        preferences: {
          ...EMPTY_SNAPSHOT.preferences,
          errataRepoUrl: COMPACT_PREFS_SENTINEL,
        },
      },
    };
  } catch {
    return { ok: false, error: '同步码已截断或损坏，无法解析（现有进度未受影响）' };
  }
}

export function parseJsonBackup(raw: string): DecodeResult {
  try {
    const parsed = JSON.parse(raw) as Partial<UserProgressSnapshot>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.version !== 1 ||
      typeof parsed.progress !== 'object' ||
      parsed.progress === null ||
      Array.isArray(parsed.progress)
    ) {
      return { ok: false, error: 'JSON 备份格式无效或版本号不匹配（需 version: 1）' };
    }

    const sanitizedProgress: Record<string, QuestionProgress> = {};
    for (const [key, entry] of Object.entries(parsed.progress as Record<string, unknown>)) {
      if (!isValidProgressEntry(entry)) {
        return { ok: false, error: `JSON 备份中的题目记录 "${key}" 结构损坏，已中止导入` };
      }
      sanitizedProgress[key] = {
        questionId: entry.questionId,
        mastery: entry.mastery,
        attempts: entry.attempts,
        correctCount: typeof entry.correctCount === 'number' ? entry.correctCount : 0,
        streak: typeof entry.streak === 'number' ? entry.streak : 0,
        inWrongBook: Boolean(entry.inWrongBook),
        bookmarked: Boolean(entry.bookmarked),
        lastChoice: Array.isArray(entry.lastChoice) ? entry.lastChoice.map(String) : undefined,
        fillAnswer: typeof entry.fillAnswer === 'string' ? entry.fillAnswer : undefined,
        draftCode: typeof entry.draftCode === 'string' ? entry.draftCode : undefined,
        checkedKeyPoints: Array.isArray(entry.checkedKeyPoints)
          ? entry.checkedKeyPoints.filter((n): n is number => typeof n === 'number')
          : undefined,
        note: typeof entry.note === 'string' ? entry.note : undefined,
        lastPracticedAt: typeof entry.lastPracticedAt === 'number' ? entry.lastPracticedAt : 0,
        nextReviewAt: typeof entry.nextReviewAt === 'number' ? entry.nextReviewAt : 0,
      };
    }

    const validExams = Array.isArray(parsed.examHistory)
      ? parsed.examHistory.filter(
          (e): e is UserProgressSnapshot['examHistory'][number] =>
            Boolean(e && typeof e === 'object' && typeof e.id === 'string' && Array.isArray(e.questionIds))
        )
      : [];

    return {
      ok: true,
      snapshot: {
        version: 1,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
        progress: sanitizedProgress,
        examHistory: validExams,
        preferences: {
          ...EMPTY_SNAPSHOT.preferences,
          ...(parsed.preferences && typeof parsed.preferences === 'object' ? parsed.preferences : {}),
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

  const isCompactIncoming = incoming.preferences?.errataRepoUrl === COMPACT_PREFS_SENTINEL;
  return {
    version: 1,
    updatedAt: Date.now(),
    progress: mergedProgress,
    examHistory: mergedExams,
    preferences: isCompactIncoming
      ? current.preferences
      : { ...current.preferences, ...incoming.preferences },
  };
}
