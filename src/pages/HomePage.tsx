import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Timer,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TopicHeatmap } from '../components/TopicHeatmap';
import { useBank } from '../hooks/useBank';
import { useProgress } from '../hooks/useProgress';

export function HomePage() {
  const { papers, questions, byPaper, auditReport } = useBank();
  const { snapshot, dueCount, wrongCount, practicedCount, masteredCount } = useProgress();
  const navigate = useNavigate();

  const [paperFilter, setPaperFilter] = useState<'all' | 'unfinished' | 'choice' | 'coding'>('all');
  const [keyword, setKeyword] = useState('');

  const totalQ = questions.length || 315;
  const overallPct = totalQ > 0 ? Math.round((practicedCount / totalQ) * 100) : 0;
  const masteredPct = totalQ > 0 ? Math.round((masteredCount / totalQ) * 100) : 0;

  // Determine smart "Continue" destination (next unseen question after most recently practiced)
  const continueTarget = useMemo(() => {
    const entries = Object.values(snapshot.progress).filter((p) => p.lastPracticedAt > 0);
    if (entries.length === 0) return '/paper/01';
    entries.sort((a, b) => b.lastPracticedAt - a.lastPracticedAt);
    const lastId = entries[0].questionId;
    const idx = questions.findIndex((q) => q.id === lastId);
    if (idx >= 0 && idx + 1 < questions.length) {
      return `/q/${questions[idx + 1].id}`;
    }
    return `/q/${lastId}`;
  }, [questions, snapshot.progress]);

  const filteredPapers = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return papers.filter((p) => {
      if (kw) {
        const hay = `${p.code} ${p.fullTitle} ${p.mainTopics.join(' ')}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      const pqs = byPaper[p.id] ?? [];
      if (paperFilter === 'unfinished') {
        const done = pqs.filter((q) => (snapshot.progress[q.id]?.attempts ?? 0) > 0).length;
        return done < pqs.length;
      }
      if (paperFilter === 'choice') {
        return pqs.some((q) => q.type === 'single' || q.type === 'multi');
      }
      if (paperFilter === 'coding') {
        return pqs.some((q) => q.type === 'coding');
      }
      return true;
    });
  }, [byPaper, keyword, paperFilter, papers, snapshot.progress]);

  return (
    <div className="space-y-8">
      {/* Hero Command Deck */}
      <section className="surface-card relative overflow-hidden rounded-2xl p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent), transparent 70%)' }}
        />

        <div className="relative grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="silk-badge inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)]">
                <Sparkles className="h-3.5 w-3.5" />
                26 套真实公司笔试卷 · 315 题全量审核重构
              </span>
              <Link
                to="/audit"
                className="silk-badge inline-flex items-center gap-1 rounded-full border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] text-[var(--ink-secondary)] hover:border-[var(--accent)]"
              >
                <FileCheck2 className="h-3 w-3 text-[var(--accent)]" />
                纠偏 {auditReport.counts.fixed} · 深度扩充 {auditReport.counts.expanded}
              </Link>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
              嵌入式工程师笔试真题作战室
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
              覆盖 C17 指针与内存布局、宏陷阱、MCU 外设（I²C/SPI/UART/ADC/TIM/WDT）、RTOS、模数电路计算与手写算法编程。每题附带高清原卷扫描对比、四段式深度精讲与艾宾浩斯智能错题排期。
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => navigate(continueTarget)}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[var(--accent-hover)]"
              >
                <Play className="h-4 w-4 fill-current" />
                {practicedCount > 0 ? '继续刷题' : '从第 01 套开刷'}
              </button>
              <Link
                to="/exam"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <Timer className="h-4 w-4" />
                限时模拟考场
              </Link>
              <Link
                to="/review"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-silk)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--danger)] hover:text-[var(--danger)]"
              >
                <RotateCcw className="h-4 w-4" />
                错题复习
                {dueCount > 0 && (
                  <span className="font-mono-tech rounded-full bg-[var(--danger)] px-1.5 text-xs text-white">
                    {dueCount}
                  </span>
                )}
              </Link>
            </div>
          </div>

          {/* Right KPI Telemetry Panel */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-5 lg:grid-cols-2">
            <div className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] p-3.5">
              <div className="text-[11px] font-medium text-[var(--ink-muted)]">总刷题进度</div>
              <div className="font-mono-tech mt-1 text-2xl font-bold text-[var(--ink-primary)]">
                {practicedCount}
                <span className="text-sm font-normal text-[var(--ink-muted)]">/{totalQ}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--border-silk)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all"
                  style={{ width: `${overallPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] p-3.5">
              <div className="text-[11px] font-medium text-[var(--ink-muted)]">已彻底掌握</div>
              <div className="font-mono-tech mt-1 text-2xl font-bold text-[var(--accent)]">
                {masteredCount}
                <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">({masteredPct}%)</span>
              </div>
              <div className="mt-2 flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                连续巩固自动升级间隔
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] p-3.5">
              <div className="text-[11px] font-medium text-[var(--ink-muted)]">今日到期复习</div>
              <div
                className={`font-mono-tech mt-1 text-2xl font-bold ${
                  dueCount > 0 ? 'text-[var(--danger)]' : 'text-[var(--ink-primary)]'
                }`}
              >
                {dueCount}
              </div>
              <div className="mt-1 text-[11px] text-[var(--ink-muted)]">艾宾浩斯队列</div>
            </div>

            <div className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] p-3.5">
              <div className="text-[11px] font-medium text-[var(--ink-muted)]">活跃错题本</div>
              <div className="font-mono-tech mt-1 text-2xl font-bold text-[var(--amber)]">{wrongCount}</div>
              <div className="mt-1 text-[11px] text-[var(--ink-muted)]">连对 2 次自动移出</div>
            </div>
          </div>
        </div>
      </section>

      {/* Topic Heatmap */}
      <TopicHeatmap />

      {/* 26 Real Company Exam Papers */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold tracking-tight text-[var(--ink-primary)] sm:text-lg">
              26 套真实公司笔试真卷
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              按卷逐题还原真实笔试节奏，随时展开原卷照片核对题面与手写批注
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="搜公司 / 考点..."
                className="w-44 rounded-lg border border-[var(--border-silk)] bg-[var(--bg-surface)] py-1.5 pr-3 pl-8 text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
              />
            </div>
            {(
              [
                ['all', '全部 26 套'],
                ['unfinished', '未刷完'],
                ['choice', '含选择题'],
                ['coding', '含编程题'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPaperFilter(k)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  paperFilter === k
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-silk)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPapers.map((paper) => {
            const pqs = byPaper[paper.id] ?? [];
            const total = pqs.length || paper.questionCount;
            const practiced = pqs.filter((q) => (snapshot.progress[q.id]?.attempts ?? 0) > 0).length;
            const mastered = pqs.filter((q) => snapshot.progress[q.id]?.mastery === 'mastered').length;
            const pct = total > 0 ? Math.round((practiced / total) * 100) : 0;
            const choiceCnt = (paper.typeCounts?.single ?? 0) + (paper.typeCounts?.multi ?? 0);
            const codingCnt = paper.typeCounts?.coding ?? 0;

            return (
              <Link
                key={paper.id}
                to={`/paper/${paper.id}`}
                className="surface-card group flex flex-col justify-between rounded-2xl p-4 transition-all hover:-translate-y-0.5 hover:border-[var(--accent)]/60"
              >
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="silk-badge rounded-md border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-2 py-0.5 text-xs font-bold text-[var(--accent)]">
                      {paper.code}
                    </span>
                    <span className="font-mono-tech text-xs text-[var(--ink-muted)]">
                      {total} 题{choiceCnt > 0 ? ` · ${choiceCnt}选择` : ''}
                      {codingCnt > 0 ? ` · ${codingCnt}编程` : ''}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-[var(--ink-primary)] group-hover:text-[var(--accent)]">
                    {paper.title}
                  </h3>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {paper.mainTopics.slice(0, 4).map((t) => (
                      <span
                        key={t}
                        className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)]"
                      >
                        {t}
                      </span>
                    ))}
                  </div>

                  {paper.gapNote && (
                    <div className="mt-2.5 flex items-center gap-1 text-[11px] text-[var(--amber)]">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{paper.gapNote}</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 border-t border-[var(--border-silk)] pt-3">
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="font-mono-tech text-[var(--ink-muted)]">
                      已练 {practiced}/{total} · 掌握 {mastered}
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-medium text-[var(--accent)]">
                      开刷 <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--border-silk)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
