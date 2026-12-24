import { createContext, useContext, useMemo, type ReactNode } from 'react';
import auditReportJson from '../../data/audit-report.json';
import papersJson from '../../data/papers.json';
import questionsJson from '../../data/questions.json';
import topicsJson from '../../data/topics.json';
import type { AuditReport, PaperMeta, Question, TopicMeta } from '../types/question';

export interface BankData {
  questions: Question[];
  papers: PaperMeta[];
  topics: TopicMeta[];
  auditReport: AuditReport;
  byId: Record<string, Question>;
  byPaper: Record<string, Question[]>;
  byTopic: Record<string, Question[]>;
  paperById: Record<string, PaperMeta>;
  topicById: Record<string, TopicMeta>;
}

export function buildBankData(
  questions: Question[],
  papers: PaperMeta[],
  topics: TopicMeta[],
  auditReport: AuditReport
): BankData {
  const byId: Record<string, Question> = {};
  const byPaper: Record<string, Question[]> = {};
  const byTopic: Record<string, Question[]> = {};
  const paperById: Record<string, PaperMeta> = {};
  const topicById: Record<string, TopicMeta> = {};

  for (const p of papers) paperById[p.id] = p;
  for (const t of topics) topicById[t.id] = t;

  for (const q of questions) {
    byId[q.id] = q;
    (byPaper[q.paperId] ??= []).push(q);
    (byTopic[q.topicId] ??= []).push(q);
  }
  for (const list of Object.values(byPaper)) {
    list.sort((a, b) => a.indexInPaper - b.indexInPaper);
  }

  return { questions, papers, topics, auditReport, byId, byPaper, byTopic, paperById, topicById };
}

const defaultBank = buildBankData(
  questionsJson as unknown as Question[],
  papersJson as unknown as PaperMeta[],
  topicsJson as unknown as TopicMeta[],
  auditReportJson as unknown as AuditReport
);

const BankContext = createContext<BankData>(defaultBank);

export function BankProvider({ children, data }: { children: ReactNode; data?: BankData }) {
  const value = useMemo(() => data ?? defaultBank, [data]);
  return <BankContext.Provider value={value}>{children}</BankContext.Provider>;
}

export function useBank(): BankData {
  return useContext(BankContext);
}
