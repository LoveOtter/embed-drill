import { AlertTriangle, Bookmark, CheckCircle2, Image, Search, Star, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useBank } from '../hooks/useBank';
import { useProgress } from '../hooks/useProgress';
import {
  DOMAIN_META,
  QUESTION_TYPE_LABEL,
  type DomainId,
  type QuestionType,
} from '../types/question';

export function BankPage() {
  const { questions, topics } = useBank();
  const { snapshot } = useProgress();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [domain, setDomain] = useState<string>(searchParams.get('domain') ?? 'all');
  const [topicId, setTopicId] = useState<string>(searchParams.get('topic') ?? 'all');
  const [qtype, setQtype] = useState<string>('all');
  const [difficulty, setDifficulty] = useState<string>('all');
  const [status, setStatus] = useState<string>('all');
  const [onlyControversy, setOnlyControversy] = useState(false);
  const [onlyDiagram, setOnlyDiagram] = useState(false);

  const filtered = useMemo(() => {
    const kw = query.trim().toLowerCase();
    return questions.filter((q) => {
      if (domain !== 'all' && q.domain !== domain) return false;
      if (topicId !== 'all' && q.topicId !== topicId) return false;
      if (qtype !== 'all' && q.type !== qtype) return false;
      if (difficulty !== 'all' && String(q.difficulty) !== difficulty) return false;
      if (onlyControversy && !q.controversy) return false;
      if (onlyDiagram && q.stemImages.length === 0) return false;

      const p = snapshot.progress[q.id];
      if (status === 'unseen' && (p?.attempts ?? 0) > 0) return false;
      if (status === 'mastered' && !(p?.mastery === 'mastered' && p.attempts > 0)) return false;
      if (status === 'wrong' && !p?.inWrongBook) return false;
      if (status === 'bookmarked' && !p?.bookmarked) return false;

      if (kw) {
        const hay = [
          q.id,
          q.title,
          q.topicName,
          q.subTags.join(' '),
          q.stem,
          q.shortAnswer,
          q.explanation.conclusion,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [difficulty, domain, onlyControversy, onlyDiagram, qtype, query, questions, snapshot.progress, status, topicId]);

  const resetFilters = () => {
    setQuery('');
    setDomain('all');
    setTopicId('all');
    setQtype('all');
    setDifficulty('all');
    setStatus('all');
    setOnlyControversy(false);
    setOnlyDiagram(false);
    setSearchParams({});
  };

  return (
    <div className="space-y-5">
      <div className="surface-card rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-[var(--ink-primary)]">全题库精准检索（315 题）</h1>
            <p className="text-xs text-[var(--ink-muted)]">
              支持题号、代码关键词、知识点、题型、难度、争议陷阱与电路题图多维组合筛选
            </p>
          </div>
          <span className="font-mono-tech rounded-lg bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)]">
            命中 {filtered.length} / {questions.length} 题
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜题号 (08-01)、volatile、指针、运放、I2C、malloc..."
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] py-2 pr-3 pl-9 text-sm text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
            />
          </div>

          <select
            value={domain}
            onChange={(e) => {
              setDomain(e.target.value);
              setTopicId('all');
            }}
            className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--ink-primary)] md:col-span-2"
          >
            <option value="all">全部知识域</option>
            {(Object.keys(DOMAIN_META) as DomainId[]).map((d) => (
              <option key={d} value={d}>
                {DOMAIN_META[d].label}
              </option>
            ))}
          </select>

          <select
            value={topicId}
            onChange={(e) => setTopicId(e.target.value)}
            className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--ink-primary)] md:col-span-2"
          >
            <option value="all">全部 34 考点</option>
            {topics
              .filter((t) => domain === 'all' || t.domain === domain)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.questionCount})
                </option>
              ))}
          </select>

          <select
            value={qtype}
            onChange={(e) => setQtype(e.target.value)}
            className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--ink-primary)] md:col-span-3"
          >
            <option value="all">全部题型</option>
            {(Object.keys(QUESTION_TYPE_LABEL) as QuestionType[]).map((t) => (
              <option key={t} value={t}>
                {QUESTION_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
          >
            <option value="all">全部难度</option>
            <option value="1">★ 基础</option>
            <option value="2">★★ 进阶</option>
            <option value="3">★★★ 硬核</option>
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
          >
            <option value="all">全部状态</option>
            <option value="unseen">未做过</option>
            <option value="wrong">错题本</option>
            <option value="mastered">已掌握</option>
            <option value="bookmarked">已收藏</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyControversy((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              onlyControversy
                ? 'border-[var(--amber)] bg-[var(--amber-soft)] text-[var(--amber)]'
                : 'border-[var(--border-silk)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            仅看争议/UB陷阱
          </button>

          <button
            type="button"
            onClick={() => setOnlyDiagram((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              onlyDiagram
                ? 'border-[var(--info)] bg-[var(--info-soft)] text-[var(--info)]'
                : 'border-[var(--border-silk)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
            }`}
          >
            <Image className="h-3.5 w-3.5" />
            仅看含电路/时序图
          </button>

          <button
            type="button"
            onClick={resetFilters}
            className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-3.5 w-3.5" />
            重置筛选
          </button>
        </div>
      </div>

      {/* Results List */}
      <div className="space-y-2.5">
        {filtered.map((q) => {
          const p = snapshot.progress[q.id];
          return (
            <Link
              key={q.id}
              to={`/q/${q.id}`}
              className="surface-card flex flex-col justify-between gap-2 rounded-xl px-4 py-3.5 transition-all hover:border-[var(--accent)]/60 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="silk-badge rounded border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-xs font-bold text-[var(--accent)]">
                    {q.id}
                  </span>
                  <span className="text-sm font-semibold text-[var(--ink-primary)]">{q.title}</span>
                  <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                    {QUESTION_TYPE_LABEL[q.type]}
                  </span>
                  <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[11px] text-[var(--accent)]">
                    {q.topicName}
                  </span>
                  {q.controversy && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-[var(--amber-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--amber)]">
                      <AlertTriangle className="h-3 w-3" /> 争议/陷阱
                    </span>
                  )}
                  {q.stemImages.length > 0 && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-[var(--info-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--info)]">
                      <Image className="h-3 w-3" /> 含图
                    </span>
                  )}
                </div>
                <p className="truncate text-xs text-[var(--ink-muted)]">{q.stem.replace(/[`#*]/g, '')}</p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="inline-flex items-center gap-0.5">
                  {Array.from({ length: 3 }, (_, i) => (
                    <Star
                      key={i}
                      className={`h-3 w-3 ${
                        i < q.difficulty ? 'fill-[var(--amber)] text-[var(--amber)]' : 'text-[var(--border-strong)]'
                      }`}
                    />
                  ))}
                </span>
                {p?.bookmarked && <Bookmark className="h-4 w-4 fill-[var(--amber)] text-[var(--amber)]" />}
                {p?.mastery === 'mastered' && p.attempts > 0 && (
                  <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />
                )}
                {p?.inWrongBook && (
                  <span className="rounded bg-[var(--danger-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--danger)]">
                    错题
                  </span>
                )}
              </div>
            </Link>
          );
        })}

        {filtered.length === 0 && (
          <div className="surface-card rounded-2xl p-10 text-center text-sm text-[var(--ink-muted)]">
            没有符合当前条件的题目，试试清空关键词或放宽筛选条件。
          </div>
        )}
      </div>
    </div>
  );
}
