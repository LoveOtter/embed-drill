import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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

  // Ref + serialized write queue ensure concurrent field edits never clobber each other
  const snapshotRef = useRef<UserProgressSnapshot>(EMPTY_SNAPSHOT);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  const enqueueMutation = useCallback(
    (
      updater: (cur: UserProgressSnapshot) => UserProgressSnapshot,
      persist: (next: UserProgressSnapshot) => Promise<unknown>
    ): Promise<void> => {
      const next = updater(snapshotRef.current);
      snapshotRef.current = next;
      setSnapshot(next);
      const task = writeQueueRef.current.then(async () => {
        await persist(next);
      });
      writeQueueRef.current = task.catch(() => {});
      return task;
    },
    []
  );

  useEffect(() => {
    let active = true;
    store.loadSnapshot().then((loaded) => {
      if (active) {
        snapshotRef.current = loaded;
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
      let updatedRec: QuestionProgress | null = null;
      await enqueueMutation(
        (cur) => {
          const existing = cur.progress[questionId];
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
          updatedRec = { ...base, ...patch, questionId };
          return {
            ...cur,
            updatedAt: Date.now(),
            progress: { ...cur.progress, [questionId]: updatedRec },
          };
        },
        () => store.saveQuestionProgress(updatedRec!)
      );
    },
    [enqueueMutation, store]
  );

  const rateQuestion = useCallback(
    async (questionId: string, rating: MasteryLevel, extra?: Partial<QuestionProgress>) => {
      let scheduledRec: QuestionProgress | null = null;
      await enqueueMutation(
        (cur) => {
          scheduledRec = scheduleNextReview(cur.progress[questionId], rating, Date.now(), {
            ...extra,
            questionId,
          });
          return {
            ...cur,
            updatedAt: Date.now(),
            progress: { ...cur.progress, [questionId]: scheduledRec },
          };
        },
        () => store.saveQuestionProgress(scheduledRec!)
      );
    },
    [enqueueMutation, store]
  );

  const toggleBookmark = useCallback(
    async (questionId: string) => {
      const curBm = snapshotRef.current.progress[questionId]?.bookmarked ?? false;
      await upsertField(questionId, { bookmarked: !curBm });
    },
    [upsertField]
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
      const prevAttempts = snapshotRef.current.progress[questionId]?.attempts ?? 0;
      await upsertField(questionId, {
        mastery: 'mastered',
        attempts: Math.max(1, prevAttempts + 1),
        inWrongBook: false,
        lastChoice: selected,
        lastPracticedAt: Date.now(),
        nextReviewAt: Date.now() + 365 * 24 * 60 * 60 * 1000,
      });
    },
    [upsertField]
  );

  const addExamRecord = useCallback(
    async (record: ExamRecord) => {
      await enqueueMutation(
        (cur) => {
          const idx = cur.examHistory.findIndex((e) => e.id === record.id);
          const nextHistory =
            idx >= 0
              ? cur.examHistory.map((e, i) => (i === idx ? record : e))
              : [record, ...cur.examHistory].slice(0, 50);
          return { ...cur, updatedAt: Date.now(), examHistory: nextHistory };
        },
        () => store.appendExamRecord(record)
      );
    },
    [enqueueMutation, store]
  );

  const addBatchToWrongBook = useCallback(
    async (questionIds: string[]) => {
      await enqueueMutation(
        (cur) => {
          const now = Date.now();
          const nextProgress = { ...cur.progress };
          for (const qid of questionIds) {
            nextProgress[qid] = scheduleNextReview(nextProgress[qid], 'unknown', now, {
              questionId: qid,
              inWrongBook: true,
            });
          }
          return { ...cur, updatedAt: now, progress: nextProgress };
        },
        (next) => store.saveSnapshot(next)
      );
    },
    [enqueueMutation, store]
  );

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      await enqueueMutation(
        (cur) => ({
          ...cur,
          updatedAt: Date.now(),
          preferences: { ...cur.preferences, ...patch },
        }),
        () => store.updatePreferences(patch)
      );
    },
    [enqueueMutation, store]
  );

  const importSnapshot = useCallback(
    async (incoming: UserProgressSnapshot, mode: 'merge' | 'overwrite') => {
      await enqueueMutation(
        (cur) => {
          if (mode === 'merge') return mergeSnapshots(cur, incoming);
          const preservePrefs = incoming.preferences?.errataRepoUrl === '__COMPACT_NO_PREFS__';
          return {
            ...incoming,
            updatedAt: Date.now(),
            preferences: preservePrefs ? cur.preferences : incoming.preferences,
          };
        },
        (next) => store.saveSnapshot(next)
      );
    },
    [enqueueMutation, store]
  );

  const clearAll = useCallback(async () => {
    const fresh: UserProgressSnapshot = { ...EMPTY_SNAPSHOT, progress: {}, examHistory: [], updatedAt: Date.now() };
    snapshotRef.current = fresh;
    setSnapshot(fresh);
    await store.clearAll();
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
