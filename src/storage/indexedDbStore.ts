import { del, get, set } from 'idb-keyval';
import type { ExamRecord, QuestionProgress, UserPreferences, UserProgressSnapshot } from '../types/question';
import { EMPTY_SNAPSHOT, type ProgressStore } from './ProgressStore';

const STORAGE_KEY = 'embeddrill:snapshot:v1';

async function readRaw(): Promise<UserProgressSnapshot | null> {
  try {
    const val = await get<UserProgressSnapshot>(STORAGE_KEY);
    if (val && val.version === 1) return val;
  } catch {
    // fallback to localStorage below
  }
  try {
    const ls = window.localStorage.getItem(STORAGE_KEY);
    if (ls) {
      const parsed = JSON.parse(ls) as UserProgressSnapshot;
      if (parsed && parsed.version === 1) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

async function writeRaw(snapshot: UserProgressSnapshot): Promise<void> {
  try {
    await set(STORAGE_KEY, snapshot);
  } catch {
    // ignore IDB failure in private/restricted browsers
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }
}

export function createIndexedDbStore(): ProgressStore {
  let cache: UserProgressSnapshot | null = null;

  const ensureLoaded = async (): Promise<UserProgressSnapshot> => {
    if (cache) return cache;
    const loaded = await readRaw();
    cache = loaded
      ? {
          ...EMPTY_SNAPSHOT,
          ...loaded,
          preferences: { ...EMPTY_SNAPSHOT.preferences, ...loaded.preferences },
          progress: loaded.progress ?? {},
          examHistory: loaded.examHistory ?? [],
        }
      : { ...EMPTY_SNAPSHOT, updatedAt: Date.now() };
    return cache;
  };

  return {
    async loadSnapshot() {
      return ensureLoaded();
    },

    async saveSnapshot(snapshot) {
      const next: UserProgressSnapshot = {
        ...EMPTY_SNAPSHOT,
        ...snapshot,
        version: 1,
        updatedAt: Date.now(),
        preferences: { ...EMPTY_SNAPSHOT.preferences, ...snapshot.preferences },
      };
      cache = next;
      await writeRaw(next);
    },

    async saveQuestionProgress(qProgress: QuestionProgress) {
      const current = await ensureLoaded();
      const next: UserProgressSnapshot = {
        ...current,
        updatedAt: Date.now(),
        progress: {
          ...current.progress,
          [qProgress.questionId]: qProgress,
        },
      };
      cache = next;
      await writeRaw(next);
      return next;
    },

    async appendExamRecord(record: ExamRecord) {
      const current = await ensureLoaded();
      const idx = current.examHistory.findIndex((e) => e.id === record.id);
      const nextHistory =
        idx >= 0
          ? current.examHistory.map((e, i) => (i === idx ? record : e))
          : [record, ...current.examHistory].slice(0, 50);
      const next: UserProgressSnapshot = {
        ...current,
        updatedAt: Date.now(),
        examHistory: nextHistory,
      };
      cache = next;
      await writeRaw(next);
      return next;
    },

    async updatePreferences(patch: Partial<UserPreferences>) {
      const current = await ensureLoaded();
      const next: UserProgressSnapshot = {
        ...current,
        updatedAt: Date.now(),
        preferences: { ...current.preferences, ...patch },
      };
      cache = next;
      await writeRaw(next);
      return next;
    },

    async clearAll() {
      const fresh: UserProgressSnapshot = {
        ...EMPTY_SNAPSHOT,
        progress: {},
        examHistory: [],
        updatedAt: Date.now(),
      };
      cache = fresh;
      try {
        await del(STORAGE_KEY);
      } catch {
        // ignore
      }
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
      return fresh;
    },
  };
}
