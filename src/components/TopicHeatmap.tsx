import { Link } from 'react-router-dom';
import { useBank } from '../hooks/useBank';
import { useProgress } from '../hooks/useProgress';
import { DOMAIN_META, type DomainId } from '../types/question';

const DOMAINS: DomainId[] = ['c_cpp', 'embedded', 'hardware', 'rtos_algo', 'engineering'];

function ProgressRing({ percent, color, size = 44 }: { percent: number; color: string; size?: number }) {
  const stroke = 4;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (Math.min(100, Math.max(0, percent)) / 100) * circ;
  return (
    <svg width={size} height={size} className="shrink-0 -rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--border-silk)"
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        className="transition-all duration-500"
      />
    </svg>
  );
}

export function TopicHeatmap() {
  const { topics, questions, byTopic } = useBank();
  const { snapshot } = useProgress();

  const domainStats = DOMAINS.map((d) => {
    const qs = questions.filter((q) => q.domain === d);
    const mastered = qs.filter((q) => snapshot.progress[q.id]?.mastery === 'mastered').length;
    const practiced = qs.filter((q) => (snapshot.progress[q.id]?.attempts ?? 0) > 0).length;
    const pct = qs.length > 0 ? Math.round((mastered / qs.length) * 100) : 0;
    return { domain: d, total: qs.length, mastered, practiced, pct };
  });

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-bold tracking-tight text-[var(--ink-primary)] sm:text-lg">
            五大知识域与 34 类高频考点热力图
          </h2>
          <p className="text-xs text-[var(--ink-muted)]">
            按掌握度自动着色，点击任意考点标签直接进入专项突破刷题
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs border border-[var(--border-strong)] bg-[var(--bg-elevated)]" />
            未刷
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs bg-[var(--amber-soft)] border border-[var(--amber)]/50" />
            练习中
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs bg-[var(--accent)]" />
            高掌握
          </span>
        </div>
      </div>

      {/* 5 Domain Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {domainStats.map((st) => {
          const meta = DOMAIN_META[st.domain];
          return (
            <Link
              key={st.domain}
              to={`/bank?domain=${st.domain}`}
              className="surface-card flex items-center gap-3 rounded-xl p-3.5 transition-all hover:-translate-y-0.5 hover:border-[var(--accent)]/60"
            >
              <div className="relative flex items-center justify-center">
                <ProgressRing percent={st.pct} color={meta.color} />
                <span className="font-mono-tech absolute text-[11px] font-bold text-[var(--ink-primary)]">
                  {st.pct}%
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-[var(--ink-primary)]">{meta.short}</div>
                <div className="font-mono-tech mt-0.5 text-[11px] text-[var(--ink-muted)]">
                  掌握 {st.mastered}/{st.total}
                </div>
                <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                  已练 {st.practiced} 题
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* 34 Topic Heat Cells */}
      <div className="surface-card rounded-2xl p-4">
        <div className="flex flex-wrap gap-2">
          {topics.map((t) => {
            const tqs = byTopic[t.id] ?? [];
            const total = tqs.length || t.questionCount;
            const mastered = tqs.filter((q) => snapshot.progress[q.id]?.mastery === 'mastered').length;
            const practiced = tqs.filter((q) => (snapshot.progress[q.id]?.attempts ?? 0) > 0).length;
            const hasWrong = tqs.some((q) => snapshot.progress[q.id]?.inWrongBook);
            const ratio = total > 0 ? mastered / total : 0;

            let heatCls =
              'border-[var(--border-silk)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink-primary)]';
            if (ratio >= 0.75) {
              heatCls = 'border-[var(--accent)] bg-[var(--accent)] text-white';
            } else if (ratio >= 0.35) {
              heatCls = 'border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)]';
            } else if (hasWrong) {
              heatCls = 'border-[var(--danger)]/40 bg-[var(--danger-soft)] text-[var(--danger)]';
            } else if (practiced > 0) {
              heatCls = 'border-[var(--amber)]/45 bg-[var(--amber-soft)] text-[var(--amber)]';
            }

            return (
              <Link
                key={t.id}
                to={`/topic/${t.id}`}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all hover:scale-[1.02] ${heatCls}`}
                title={`${t.name} · 已掌握 ${mastered}/${total} 题`}
              >
                <span>{t.name}</span>
                <span className="font-mono-tech rounded bg-black/10 px-1 text-[10px]">
                  {mastered > 0 ? `${mastered}/${total}` : total}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
