import { AlertTriangle, Bookmark, CheckCircle2, Clock, NotebookPen, Play, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { isDueForReview } from '../engine/srs';
import { useBank } from '../hooks/useBank';
import { useProgress } from '../hooks/useProgress';
import { QUESTION_TYPE_LABEL } from '../types/question';

type ReviewTab = 'due' | 'wrong' | 'bookmarks' | 'notes';

export function ReviewPage() {
  const { questions, topics } = useBank();
  const { snapshot } = useProgress();
  const [tab, setTab] = useState<ReviewTab>('due');
  const [topicFilter, setTopicFilter] = useState('all');

  const now = Date.now();

  const lists = useMemo(() => {
    const due = questions.filter((q) => {
      const p = snapshot.progress[q.id];
      return p ? isDueForReview(p, now) : false;
    });
    const wrong = questions.filter((q) => snapshot.progress[q.id]?.inWrongBook);
    const bookmarks = questions.filter((q) => snapshot.progress[q.id]?.bookmarked);
    const notes = questions.filter((q) => (snapshot.progress[q.id]?.note ?? '').trim().length > 0);
    return { due, wrong, bookmarks, notes };
  }, [now, questions, snapshot.progress]);

  const currentList = useMemo(
    () => lists[tab].filter((q) => topicFilter === 'all' || q.topicId === topicFilter),
    [lists, tab, topicFilter]
  );

  const tabs: { id: ReviewTab; label: string; count: number; icon: typeof Clock }[] = [
    { id: 'due', label: '今日到期复习', count: lists.due.length, icon: Clock },
    { id: 'wrong', label: '全部错题本', count: lists.wrong.length, icon: AlertTriangle },
    { id: 'bookmarks', label: '我的收藏', count: lists.bookmarks.length, icon: Bookmark },
    { id: 'notes', label: '备考笔记', count: lists.notes.length, icon: NotebookPen },
  ];

  return (
    <div className="space-y-5">
      <div className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[var(--ink-primary)]">错题本与艾宾浩斯复习中心</h1>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              按 1天 → 3天 → 7天 → 14天 → 30天 阶梯排期；错题连续 2 次标记「已掌握」自动移出高优错题本
            </p>
          </div>
          {currentList.length > 0 && (
            <Link
              to={topicFilter !== 'all' ? `/review/${tab}?topic=${encodeURIComponent(topicFilter)}` : `/review/${tab}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
            >
              <Play className="h-4 w-4 fill-current" />
              开始连续复习（{currentList.length} 题）
            </Link>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-silk)] pt-4">
          <div className="flex flex-wrap gap-2">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-silk)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                  <span className="font-mono-tech rounded-full bg-black/10 px-1.5 text-[11px]">
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            className="rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
          >
            <option value="all">全部知识点</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {currentList.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center">
          <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-[var(--accent)]" />
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            {tab === 'due'
              ? '暂无待复习题目'
              : tab === 'wrong'
              ? '错题本空空如也'
              : tab === 'bookmarks'
              ? '还没有收藏任何题目'
              : '还没有写过备考笔记'}
          </h2>
          <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
            {tab === 'due'
              ? '今天没有到期的艾宾浩斯复习任务。去挑一套真卷刷几题，或来一场限时模拟考吧！'
              : '在刷题过程中答错、收藏或记笔记的题目会自动汇总到这里。'}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white"
            >
              <Sparkles className="h-3.5 w-3.5" />
              去作战室挑卷刷题
            </Link>
            <Link
              to="/exam"
              className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)]"
            >
              开始模拟考
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {currentList.map((q) => {
            const p = snapshot.progress[q.id];
            return (
              <Link
                key={q.id}
                to={`/q/${q.id}`}
                className="surface-card block rounded-xl p-4 transition-all hover:border-[var(--accent)]/60"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="silk-badge rounded border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-xs font-bold text-[var(--accent)]">
                      {q.id}
                    </span>
                    <span className="text-sm font-bold text-[var(--ink-primary)]">{q.title}</span>
                    <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                      {QUESTION_TYPE_LABEL[q.type]}
                    </span>
                    <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[11px] text-[var(--accent)]">
                      {q.topicName}
                    </span>
                  </div>
                  <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                    练习 {p?.attempts ?? 0} 次 · 下次复习{' '}
                    {p?.nextReviewAt ? new Date(p.nextReviewAt).toLocaleDateString() : '-'}
                  </div>
                </div>
                {p?.note && (
                  <div className="mt-2 rounded-lg bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--ink-secondary)]">
                    笔记：{p.note}
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
