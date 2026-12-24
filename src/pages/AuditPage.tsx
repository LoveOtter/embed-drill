import { AlertTriangle, CheckCircle2, FileCheck2, Search, ShieldCheck, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useBank } from '../hooks/useBank';

export function AuditPage() {
  const { auditReport } = useBank();
  const [filter, setFilter] = useState<'all' | 'fixed' | 'expanded' | 'verified' | 'controversy'>('all');
  const [kw, setKw] = useState('');

  const filteredItems = useMemo(() => {
    const q = kw.trim().toLowerCase();
    return auditReport.items.filter((it) => {
      if (filter === 'controversy' && !it.controversyKind) return false;
      if (filter !== 'all' && filter !== 'controversy' && it.status !== filter) return false;
      if (q) {
        const hay = `${it.id} ${it.title} ${it.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [auditReport.items, filter, kw]);

  return (
    <div className="space-y-6">
      {/* Header & KPIs */}
      <div className="surface-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="silk-badge inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)]">
              <ShieldCheck className="h-3.5 w-3.5" />
              全量 315 题技术审核与解析升级透明日志
            </span>
            <h1 className="mt-2.5 text-2xl font-bold text-[var(--ink-primary)]">题库审核与勘误说明</h1>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              覆盖全部 {auditReport.totalPapers} 套真卷 · {auditReport.totalQuestions} 题 · {auditReport.totalImages} 张原卷图（生成于 {auditReport.generatedAt || '构建期'}）
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[var(--amber)]/35 bg-[var(--amber-soft)] p-4">
            <div className="text-xs font-medium text-[var(--amber)]">纠偏与精度修正 (fixed)</div>
            <div className="font-mono-tech mt-1 text-2xl font-bold text-[var(--ink-primary)]">
              {auditReport.counts.fixed}
            </div>
            <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">补全遗漏前提、修正技术/数值瑕疵</div>
          </div>
          <div className="rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)] p-4">
            <div className="text-xs font-medium text-[var(--accent)]">深度重构扩充 (expanded)</div>
            <div className="font-mono-tech mt-1 text-2xl font-bold text-[var(--ink-primary)]">
              {auditReport.counts.expanded}
            </div>
            <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">升级为完整四段式推演 + 踩坑 + 追问</div>
          </div>
          <div className="rounded-xl border border-[var(--info)]/35 bg-[var(--info-soft)] p-4">
            <div className="text-xs font-medium text-[var(--info)]">核验通过 (verified)</div>
            <div className="font-mono-tech mt-1 text-2xl font-bold text-[var(--ink-primary)]">
              {auditReport.counts.verified}
            </div>
            <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">原解析准确，完成复核与结构化</div>
          </div>
          <div className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] p-4">
            <div className="text-xs font-medium text-[var(--ink-secondary)]">争议 / UB / 缺口专门标注</div>
            <div className="font-mono-tech mt-1 text-2xl font-bold text-[var(--ink-primary)]">
              {auditReport.counts.controversy}
            </div>
            <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">避免系统对双解/UB 题强行判错</div>
          </div>
        </div>
      </div>

      {/* Conventions & Original Exam Gaps */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="surface-card rounded-2xl p-5">
          <h2 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-[var(--ink-primary)]">
            <FileCheck2 className="h-4 w-4 text-[var(--accent)]" />
            全站默认判定与标准约定
          </h2>
          <ul className="space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            {auditReport.conventions.map((c, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="surface-card rounded-2xl p-5">
          <h2 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-[var(--ink-primary)]">
            <AlertTriangle className="h-4 w-4 text-[var(--amber)]" />
            原卷照片缺口清单（不臆造缺失题面）
          </h2>
          <div className="space-y-2">
            {auditReport.gaps.map((g) => (
              <div
                key={g.paperId}
                className="flex items-start justify-between gap-3 rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              >
                <Link
                  to={`/paper/${g.paperId}`}
                  className="shrink-0 font-semibold text-[var(--accent)] hover:underline"
                >
                  第 {g.paperId} 套
                </Link>
                <span className="flex-1 text-[var(--ink-secondary)]">{g.note}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Searchable Per-Question Audit Table */}
      <div className="surface-card rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', `全部 (${auditReport.items.length})`],
                ['fixed', `纠偏修正 (${auditReport.counts.fixed})`],
                ['expanded', `深度重构 (${auditReport.counts.expanded})`],
                ['verified', `核验通过 (${auditReport.counts.verified})`],
                ['controversy', `含争议/陷阱 (${auditReport.counts.controversy})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  filter === k
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-silk)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={kw}
              onChange={(e) => setKw(e.target.value)}
              placeholder="搜题号或修正摘要..."
              className="w-52 rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] py-1.5 pr-3 pl-8 text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>

        <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
          {filteredItems.map((it) => (
            <Link
              key={it.id}
              to={`/q/${it.id}`}
              className="flex flex-col justify-between gap-1.5 rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs transition-colors hover:border-[var(--accent)] sm:flex-row sm:items-center"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tech font-bold text-[var(--accent)]">{it.id}</span>
                <span className="font-semibold text-[var(--ink-primary)]">{it.title}</span>
                <span
                  className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    it.status === 'fixed'
                      ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                      : it.status === 'expanded'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'bg-[var(--info-soft)] text-[var(--info)]'
                  }`}
                >
                  <Wrench className="h-2.5 w-2.5" />
                  {it.status === 'fixed' ? '已纠偏' : it.status === 'expanded' ? '深度重构' : '已核验'}
                </span>
              </div>
              <span className="text-[var(--ink-secondary)] sm:max-w-[55%] sm:text-right">{it.summary}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
