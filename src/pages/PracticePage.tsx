import { ArrowLeft, AlertCircle, Grid, Home, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { QuestionWorkspace } from '../components/QuestionWorkspace';
import { isDueForReview } from '../engine/srs';
import { useBank } from '../hooks/useBank';
import { useProgress } from '../hooks/useProgress';
import type { Question } from '../types/question';

export type PracticeMode = 'paper' | 'topic' | 'single' | 'review';

export function PracticePage({ mode }: { mode: PracticeMode }) {
  const { paperId, topicId, questionId, reviewType } = useParams();
  const [searchParams] = useSearchParams();
  const reviewTopicFilter = searchParams.get('topic') ?? 'all';
  const { questions, byId, byPaper, byTopic, paperById, topicById } = useBank();
  const { snapshot, loading } = useProgress();
  const navigate = useNavigate();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [showNavGrid, setShowNavGrid] = useState(false);

  // Freeze review queue IDs on session entry so rating/answering doesn't evict the active question mid-session
  const [frozenReviewIds, setFrozenReviewIds] = useState<string[] | null>(null);
  const frozenKeyRef = useRef<string>('');
  const reviewKey = `${mode}:${reviewType ?? 'due'}:${reviewTopicFilter}`;

  useEffect(() => {
    if (mode !== 'review') {
      frozenKeyRef.current = '';
      setFrozenReviewIds(null);
      return;
    }
    if (loading) return;
    if (frozenKeyRef.current === reviewKey) return;
    frozenKeyRef.current = reviewKey;

    const now = Date.now();
    const rt = reviewType ?? 'due';
    let list: Question[] = [];
    if (rt === 'due') {
      list = questions.filter((q) => {
        const p = snapshot.progress[q.id];
        return p ? isDueForReview(p, now) : false;
      });
    } else if (rt === 'wrong') {
      list = questions.filter((q) => snapshot.progress[q.id]?.inWrongBook);
    } else if (rt === 'bookmarks') {
      list = questions.filter((q) => snapshot.progress[q.id]?.bookmarked);
    } else if (rt === 'notes') {
      list = questions.filter((q) => (snapshot.progress[q.id]?.note ?? '').trim().length > 0);
    }
    if (reviewTopicFilter !== 'all') {
      list = list.filter((q) => q.topicId === reviewTopicFilter);
    }
    setFrozenReviewIds(list.map((q) => q.id));
    setCurrentIndex(0);
  }, [loading, mode, questions, reviewKey, reviewTopicFilter, reviewType, snapshot.progress]);

  const session = useMemo<{ title: string; subtitle?: string; gapNote?: string | null; list: Question[] }>(() => {
    if (mode === 'paper' && paperId) {
      const p = paperById[paperId];
      return {
        title: p ? p.fullTitle : `第 ${paperId} 套`,
        subtitle: p?.note,
        gapNote: p?.gapNote,
        list: byPaper[paperId] ?? [],
      };
    }
    if (mode === 'topic' && topicId) {
      const t = topicById[topicId];
      return {
        title: t ? `知识点专项：${t.name}` : `知识点 ${topicId}`,
        subtitle: t ? `覆盖 ${t.paperCount} 套真卷 · 共 ${(byTopic[topicId] ?? []).length} 道真题` : undefined,
        list: byTopic[topicId] ?? [],
      };
    }
    if (mode === 'review') {
      const rt = reviewType ?? 'due';
      const titleMap: Record<string, string> = {
        due: '今日到期复习',
        wrong: '错题本连续重刷',
        bookmarks: '收藏题连续复习',
        notes: '我的笔记题目',
      };
      const topicSuffix =
        reviewTopicFilter !== 'all' && topicById[reviewTopicFilter]
          ? ` · ${topicById[reviewTopicFilter].name}`
          : '';
      const list = (frozenReviewIds ?? []).map((id) => byId[id]).filter(Boolean);
      return {
        title: `${titleMap[rt] ?? '复习队列'}${topicSuffix}`,
        subtitle: `本次固定复习队列共 ${list.length} 题（作答后保留当前题查看精讲）`,
        list,
      };
    }
    if (mode === 'single' && questionId) {
      const q = byId[questionId];
      if (!q) {
        return { title: `题目 ${questionId}`, list: [] };
      }
      const siblings = byPaper[q.paperId] ?? [q];
      const p = paperById[q.paperId];
      return {
        title: p ? p.fullTitle : `第 ${q.paperId} 套`,
        subtitle: p?.note,
        gapNote: p?.gapNote,
        list: siblings,
      };
    }
    return { title: '刷题模式', list: [] };
  }, [byId, byPaper, byTopic, frozenReviewIds, mode, paperById, paperId, questionId, reviewTopicFilter, reviewType, topicById, topicId]);

  useEffect(() => {
    if (mode === 'single' && questionId) {
      const idx = session.list.findIndex((q) => q.id === questionId);
      setCurrentIndex(idx >= 0 ? idx : 0);
    } else if (mode !== 'review') {
      setCurrentIndex(0);
    }
  }, [mode, paperId, topicId, questionId, session.list.length]);

  const currentQuestion = session.list[currentIndex];

  if (!currentQuestion) {
    return (
      <div className="surface-card mx-auto max-w-xl rounded-2xl p-8 text-center">
        <AlertCircle className="mx-auto mb-3 h-10 w-10 text-[var(--amber)]" />
        <h1 className="text-lg font-bold text-[var(--ink-primary)]">
          {mode === 'single' ? `未找到该题目（${questionId ?? ''}）` : '当前队列暂无题目'}
        </h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          {mode === 'review'
            ? '太棒了，当前复习队列已经清空！可以去挑一套新真卷或做一场模拟考。'
            : '链接中的题号或试卷不存在（部分原卷存在拍照缺页，未补造缺失题号）。'}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
          >
            <Home className="h-4 w-4" />
            返回作战室
          </Link>
          <Link
            to="/bank"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-medium text-[var(--ink-primary)]"
          >
            <Search className="h-4 w-4" />
            浏览全题库
          </Link>
        </div>
      </div>
    );
  }

  const jumpToIndex = (idx: number) => {
    setCurrentIndex(idx);
    setShowNavGrid(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-4">
      {/* Top Context Strip */}
      <div className="surface-card rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to={mode === 'review' ? '/review' : '/'}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              返回
            </Link>
            <div>
              <h2 className="text-sm font-bold text-[var(--ink-primary)] sm:text-base">{session.title}</h2>
              {session.subtitle && <p className="text-xs text-[var(--ink-muted)]">{session.subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono-tech rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)]">
              {currentIndex + 1} / {session.list.length}
            </span>
            <button
              type="button"
              onClick={() => setShowNavGrid((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                showNavGrid
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-silk)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Grid className="h-3.5 w-3.5" />
              答题卡
            </button>
          </div>
        </div>

        {session.gapNote && (
          <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-[var(--amber-soft)] px-3 py-1.5 text-xs text-[var(--amber)]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>原卷说明：{session.gapNote}</span>
          </div>
        )}

        {/* Thin progress bar */}
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-[var(--border-silk)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all"
            style={{ width: `${((currentIndex + 1) / session.list.length) * 100}%` }}
          />
        </div>

        {/* Collapsible Question Navigator Grid */}
        {showNavGrid && (
          <div className="mt-3.5 grid grid-cols-6 gap-1.5 border-t border-[var(--border-silk)] pt-3.5 sm:grid-cols-10 md:grid-cols-14">
            {session.list.map((q, idx) => {
              const p = snapshot.progress[q.id];
              let cls = 'border-[var(--border-silk)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]';
              if (p?.mastery === 'mastered' && p.attempts > 0) {
                cls = 'border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)]';
              } else if (p?.inWrongBook || p?.mastery === 'unknown') {
                if (p.attempts > 0) {
                  cls = 'border-[var(--danger)]/50 bg-[var(--danger-soft)] text-[var(--danger)]';
                }
              } else if (p?.mastery === 'fuzzy' && p.attempts > 0) {
                cls = 'border-[var(--amber)]/50 bg-[var(--amber-soft)] text-[var(--amber)]';
              }
              if (idx === currentIndex) {
                cls += ' ring-2 ring-[var(--accent)] font-bold';
              }
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => jumpToIndex(idx)}
                  title={`${q.id} ${q.title}`}
                  className={`font-mono-tech rounded-lg border py-1.5 text-xs transition-all hover:border-[var(--accent)] ${cls}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Question Workspace */}
      <QuestionWorkspace
        question={currentQuestion}
        hasPrev={currentIndex > 0}
        hasNext={currentIndex < session.list.length - 1}
        onPrev={() => jumpToIndex(Math.max(0, currentIndex - 1))}
        onNext={() => jumpToIndex(Math.min(session.list.length - 1, currentIndex + 1))}
        onJumpQuestion={(id) => navigate(`/q/${id}`)}
      />
    </div>
  );
}
