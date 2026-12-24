import type { ExamRecord, QuestionProgress, UserPreferences, UserProgressSnapshot } from '../types/question';

export const EMPTY_SNAPSHOT: UserProgressSnapshot = {
  version: 1,
  updatedAt: 0,
  progress: {},
  examHistory: [],
  preferences: {
    instantGradeSingle: true,
    errataRepoUrl: '',
  },
};

export interface ProgressStore {
  loadSnapshot(): Promise<UserProgressSnapshot>;
  saveSnapshot(snapshot: UserProgressSnapshot): Promise<void>;
  saveQuestionProgress(progress: QuestionProgress): Promise<UserProgressSnapshot>;
  appendExamRecord(record: ExamRecord): Promise<UserProgressSnapshot>;
  updatePreferences(patch: Partial<UserPreferences>): Promise<UserProgressSnapshot>;
  clearAll(): Promise<UserProgressSnapshot>;
}
