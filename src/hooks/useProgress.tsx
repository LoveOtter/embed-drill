import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isDueForReview, scheduleNextReview } from '../engine/srs';
import { createIndexedDbStore } from '../storage/indexedDbStore';
import { EMPTY_SNAPSHOT, type ProgressStore } from '../storage/ProgressStore';
import { mergeSnapshots } from '../storage/syncCodec';
import type {
  ExamRecord,
  MasteryLevel,
  QuestionProgress,
  UserPreferences,
  UserProgressSnapshot,
} from '../types/question';

interface ProgressContextValue {
  snapshot: UserProgressSnapshot;
  loading: boolean;
  dueCount: number;
  wrongCount: number;
  bookmarkCount: number;
  practicedCount: number;
  masteredCount: number;
  rateQuestion: (
    questionId: string,
    rating: MasteryLevel,
    extra?: Partial<QuestionProgress>
  ) => Promise<void>;
  toggleBookmark: (questionId: string) => Promise<void>;
  saveNote: (questionId: string, note: string) => Promise<void>;
  saveDraft: (questionId: string, draftCode: string) => Promise<void>;
  saveChecklist: (questionId: string, checkedKeyPoints: number[]) => Promise<void>;
  markSurveyDone: (questionId: string, selected?: string[]) => Promise<void>;
  addExamRecord: (record: ExamRecord) => Promise<void>;
  addBatchToWrongBook: (questionIds: string[]) => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  importSnapshot: (incoming: UserProgressSnapshot, mode: 'merge' | 'overwrite') => Promise<void>;
  clearAll: () => Promise<void>;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({
  children,
  store: injectedStore,
}: {
  children: ReactNode;
  store?: ProgressStore;
}) {
  const store = useMemo(() => injectedStore ?? createIndexedDbStore(), [injectedStore]);
  const [snapshot, setSnapshot] = useState<UserProgressSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    store.loadSnapshot().then((loaded) => {
      if (active) {
        setSnapshot(loaded);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [store]);

  const upsertField = useCallback(
    async (questionId: string, patch: Partial<QuestionProgress>) => {
      const existing = snapshot.progress[questionId];
      const base: QuestionProgress = existing ?? {
        questionId,
        mastery: 'unknown',
        attempts: 0,
        correctCount: 0,
        streak: 0,
        inWrongBook: false,
        bookmarked: false,
        lastPracticedAt: 0,
        nextReviewAt: 0,
      };
      const updated: QuestionProgress = { ...base, ...patch, questionId };
      const next = await store.saveQuestionProgress(updated);
      setSnapshot(next);
    },
    [snapshot.progress, store]
  );

  const rateQuestion = useCallback(
    async (questionId: string, rating: MasteryLevel, extra?: Partial<QuestionProgress>) => {
      const prev = snapshot.progress[questionId];
      const scheduled = scheduleNextReview(prev, rating, Date.now(), {
        ...extra,
        questionId,
      });
      const next = await store.saveQuestionProgress(scheduled);
      setSnapshot(next);
    },
    [snapshot.progress, store]
  );

  const toggleBookmark = useCallback(
    async (questionId: string) => {
      const cur = snapshot.progress[questionId]?.bookmarked ?? false;
      await upsertField(questionId, { bookmarked: !cur });
    },
    [snapshot.progress, upsertField]
  );

  const saveNote = useCallback(
    async (questionId: string, note: string) => {
      await upsertField(questionId, { note });
    },
    [upsertField]
  );

  const saveDraft = useCallback(
    async (questionId: string, draftCode: string) => {
      await upsertField(questionId, { draftCode });
    },
    [upsertField]
  );

  const saveChecklist = useCallback(
    async (questionId: string, checkedKeyPoints: number[]) => {
      await upsertField(questionId, { checkedKeyPoints });
    },
    [upsertField]
  );

  const markSurveyDone = useCallback(
    async (questionId: string, selected?: string[]) => {
      await upsertField(questionId, {
        mastery: 'mastered',
        attempts: Math.max(1, (snapshot.progress[questionId]?.attempts ?? 0) + 1),
        inWrongBook: false,
        lastChoice: selected,
        lastPracticedAt: Date.now(),
        nextReviewAt: Date.now() + 365 * 24 * 60 * 60 * 1000,
      });
    },
    [snapshot.progress, upsertField]
  );

  const addExamRecord = useCallback(
    async (record: ExamRecord) => {
      const next = await store.appendExamRecord(record);
      setSnapshot(next);
    },
    [store]
  );

  const addBatchToWrongBook = useCallback(
    async (questionIds: string[]) => {
      const now = Date.now();
      const nextProgress = { ...snapshot.progress };
      for (const qid of questionIds) {
        nextProgress[qid] = scheduleNextReview(nextProgress[qid], 'unknown', now, {
          questionId: qid,
          inWrongBook: true,
        });
      }
      const nextSnap: UserProgressSnapshot = {
        ...snapshot,
        updatedAt: now,
        progress: nextProgress,
      };
      await store.saveSnapshot(nextSnap);
      setSnapshot(nextSnap);
    },
    [snapshot, store]
  );

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const next = await store.updatePreferences(patch);
      setSnapshot(next);
    },
    [store]
  );

  const importSnapshot = useCallback(
    async (incoming: UserProgressSnapshot, mode: 'merge' | 'overwrite') => {
      const next = mode === 'merge' ? mergeSnapshots(snapshot, incoming) : incoming;
      await store.saveSnapshot(next);
      setSnapshot(next);
    },
    [snapshot, store]
  );

  const clearAll = useCallback(async () => {
    const fresh = await store.clearAll();
    setSnapshot(fresh);
  }, [store]);

  const metrics = useMemo(() => {
    const now = Date.now();
    const list = Object.values(snapshot.progress);
    let dueCount = 0;
    let wrongCount = 0;
    let bookmarkCount = 0;
    let practicedCount = 0;
    let masteredCount = 0;
    for (const p of list) {
      if (p.attempts > 0) practicedCount++;
      if (p.mastery === 'mastered' && p.attempts > 0) masteredCount++;
      if (p.inWrongBook) wrongCount++;
      if (p.bookmarked) bookmarkCount++;
      if (isDueForReview(p, now)) dueCount++;
    }
    return { dueCount, wrongCount, bookmarkCount, practicedCount, masteredCount };
  }, [snapshot.progress]);

  const value: ProgressContextValue = {
    snapshot,
    loading,
    ...metrics,
    rateQuestion,
    toggleBookmark,
    saveNote,
    saveDraft,
    saveChecklist,
    markSurveyDone,
    addExamRecord,
    addBatchToWrongBook,
    updatePreferences,
    importSnapshot,
    clearAll,
  };

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside ProgressProvider');
  return ctx;
}
