export type QuestionType =
  | 'single'
  | 'multi'
  | 'fill'
  | 'code_output'
  | 'coding'
  | 'circuit'
  | 'short_answer'
  | 'translation'
  | 'survey';

export type DomainId =
  | 'c_cpp'
  | 'embedded'
  | 'hardware'
  | 'rtos_algo'
  | 'engineering';

export type MasteryLevel = 'unknown' | 'fuzzy' | 'mastered';

export interface QuestionOption {
  key: string;
  text: string;
  analysis: string;
  verdict: 'correct' | 'acceptable' | 'wrong' | 'survey';
}

export interface ControversyInfo {
  kind: 'standard_diff' | 'exam_typo' | 'dual_key' | 'no_valid_option' | 'cropped';
  note: string;
}

export interface QuestionExplanation {
  conclusion: string;
  derivation: string;
  pitfalls: string;
  followUp: string;
  referenceCode?: string;
  keyPoints: string[];
}

export interface AuditMeta {
  status: 'verified' | 'fixed' | 'expanded';
  summary?: string;
}

export interface Question {
  id: string;
  paperId: string;
  indexInPaper: number;
  title: string;
  sectionLabel?: string | null;
  type: QuestionType;
  difficulty: 1 | 2 | 3;
  domain: DomainId;
  topicId: string;
  topicName: string;
  subTags: string[];
  stem: string;
  stemImages: string[];
  originalImages: string[];
  options?: QuestionOption[];
  correctKeys?: string[];
  acceptableKeys?: string[];
  acceptedTextAnswers?: string[];
  shortAnswer: string;
  explanation: QuestionExplanation;
  controversy?: ControversyInfo;
  relatedIds: string[];
  references?: { label: string; url: string }[];
  audit: AuditMeta;
}

export interface PaperMeta {
  id: string;
  code: string;
  fullTitle: string;
  title: string;
  questionCount: number;
  mainTopics: string[];
  gapNote?: string | null;
  note?: string;
  typeCounts?: Record<string, number>;
}

export interface TopicMeta {
  id: string;
  name: string;
  domain: DomainId;
  questionCount: number;
  paperCount: number;
}

export interface AuditReportItem {
  id: string;
  paperId: string;
  title: string;
  status: 'verified' | 'fixed' | 'expanded';
  summary: string;
  controversyKind?: ControversyInfo['kind'];
}

export interface AuditReport {
  generatedAt: string;
  totalQuestions: number;
  totalPapers: number;
  totalImages: number;
  counts: {
    fixed: number;
    expanded: number;
    verified: number;
    controversy: number;
  };
  conventions: string[];
  gaps: { paperId: string; title: string; note: string }[];
  items: AuditReportItem[];
}

export interface QuestionProgress {
  questionId: string;
  mastery: MasteryLevel;
  attempts: number;
  correctCount: number;
  streak: number;
  inWrongBook: boolean;
  bookmarked: boolean;
  lastChoice?: string[];
  fillAnswer?: string;
  draftCode?: string;
  checkedKeyPoints?: number[];
  note?: string;
  lastPracticedAt: number;
  nextReviewAt: number;
}

export interface ExamRecord {
  id: string;
  mode: 'paper' | 'comprehensive' | 'weak_spot';
  title: string;
  createdAt: number;
  durationSec: number;
  elapsedSec: number;
  questionIds: string[];
  scorePercent: number;
  objectiveCorrect: number;
  objectiveTotal: number;
  subjectiveScore: number;
  subjectiveTotal: number;
  domainScores: Record<DomainId, { earned: number; total: number }>;
}

export interface UserPreferences {
  instantGradeSingle: boolean;
  errataRepoUrl: string;
}

export interface UserProgressSnapshot {
  version: 1;
  updatedAt: number;
  progress: Record<string, QuestionProgress>;
  examHistory: ExamRecord[];
  preferences: UserPreferences;
}

export const DOMAIN_META: Record<DomainId, { label: string; short: string; color: string }> = {
  c_cpp: { label: 'C / C++ 核心语言', short: 'C/C++', color: '#0C7A63' },
  embedded: { label: '嵌入式外设与底层', short: '外设底层', color: '#2563EB' },
  hardware: { label: '硬件与模数电路', short: '硬件电路', color: '#B86E00' },
  rtos_algo: { label: 'RTOS 与算法结构', short: 'RTOS/算法', color: '#7C3AED' },
  engineering: { label: '工程实践与综合', short: '工程综合', color: '#0891B2' },
};

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  single: '单选',
  multi: '多选',
  fill: '填空',
  code_output: '读代码',
  coding: '编程',
  circuit: '电路/硬件',
  short_answer: '简答',
  translation: '英译汉',
  survey: '经历参考',
};
