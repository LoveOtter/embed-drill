import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Copy,
  ExternalLink,
  Flag,
  HelpCircle,
  Link2,
  NotebookPen,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { MasteryLevel, Question, QuestionProgress } from '../types/question';
import { MarkdownContent } from './MarkdownContent';

interface ExplanationPanelProps {
  question: Question;
  progress?: QuestionProgress;
  errataRepoUrl?: string;
  onRate: (rating: MasteryLevel) => void;
  onToggleChecklist: (indices: number[]) => void;
  onSaveNote: (note: string) => void;
  onJumpQuestion?: (id: string) => void;
}

const AUDIT_BADGE = {
  fixed: { label: '审核已纠偏', cls: 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber)]/30' },
  expanded: { label: '解析深度重构', cls: 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/30' },
  verified: { label: 'C17 核验通过', cls: 'bg-[var(--info-soft)] text-[var(--info)] border-[var(--info)]/30' },
};

export function ExplanationPanel({
  question,
  progress,
  errataRepoUrl,
  onRate,
  onToggleChecklist,
  onSaveNote,
  onJumpQuestion,
}: ExplanationPanelProps) {
  const [note, setNote] = useState(progress?.note ?? '');
  const [copiedMode, setCopiedMode] = useState<'link' | 'md' | 'errata' | null>(null);
  const noteTimerRef = useRef<number | null>(null);
  const latestNoteRef = useRef(note);
  const onSaveNoteRef = useRef(onSaveNote);
  onSaveNoteRef.current = onSaveNote;

  useEffect(() => {
    const next = progress?.note ?? '';
    setNote(next);
    latestNoteRef.current = next;
    return () => {
      if (noteTimerRef.current !== null) {
        window.clearTimeout(noteTimerRef.current);
        noteTimerRef.current = null;
        onSaveNoteRef.current(latestNoteRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const handleNoteChange = (val: string) => {
    setNote(val);
    latestNoteRef.current = val;
    if (noteTimerRef.current !== null) window.clearTimeout(noteTimerRef.current);
    noteTimerRef.current = window.setTimeout(() => {
      noteTimerRef.current = null;
      onSaveNoteRef.current(val);
    }, 300);
  };

  const flushNote = () => {
    if (noteTimerRef.current !== null) {
      window.clearTimeout(noteTimerRef.current);
      noteTimerRef.current = null;
      onSaveNoteRef.current(latestNoteRef.current);
    }
  };

  const checked = new Set(progress?.checkedKeyPoints ?? []);
  const togglePoint = (idx: number) => {
    const next = new Set(checked);
    if (next.has(idx)) next.delete(idx);
    else next.add(idx);
    onToggleChecklist(Array.from(next).sort((a, b) => a - b));
  };

  const copyText = async (text: string, mode: 'link' | 'md' | 'errata') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(null), 1800);
    } catch {
      // ignore
    }
  };

  const shareLink = () => {
    const base = window.location.href.split('#')[0];
    copyText(`${base}#/q/${question.id}`, 'link');
  };

  const copyMarkdownCard = () => {
    const md = [
      `### ${question.id} ${question.title}（${question.topicName}）`,
      '',
      `**题目**：${question.stem}`,
      '',
      `**核心结论**：${question.explanation.conclusion}`,
      '',
      `**分步推导**：\n${question.explanation.derivation}`,
      '',
      `**常见踩坑**：${question.explanation.pitfalls}`,
      '',
      `**面试延伸**：${question.explanation.followUp}`,
    ].join('\n');
    copyText(md, 'md');
  };

  const handleErrata = () => {
    const title = `[勘误反馈] 题目 ${question.id} ${question.title}`;
    const body = `题号：${question.id}（第 ${question.paperId} 套）\n标题：${question.title}\n当前结论：${question.shortAnswer}\n\n发现的问题与建议修正：\n`;
    if (errataRepoUrl?.trim()) {
      const clean = errataRepoUrl.trim().replace(/\/+$/, '');
      const url = `${clean}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      copyText(`${title}\n\n${body}`, 'errata');
    }
  };

  const auditStyle = AUDIT_BADGE[question.audit.status];
  const showChecklist =
    question.type !== 'single' &&
    question.type !== 'multi' &&
    question.type !== 'survey' &&
    question.explanation.keyPoints.length > 0;

  return (
    <section
      className="mt-6 space-y-5 border-t border-dashed border-[var(--border-strong)] pt-6"
      aria-label="解析面板"
    >
      {/* Top audit & action strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
            <Sparkles className="h-4 w-4 text-[var(--accent)]" />
            四段式精讲解析
          </span>
          <span className={`silk-badge rounded-full border px-2 py-0.5 text-[11px] font-medium ${auditStyle.cls}`}>
            {auditStyle.label}
          </span>
          {question.audit.summary && (
            <span className="text-xs text-[var(--ink-muted)]">{question.audit.summary}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={shareLink}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            {copiedMode === 'link' ? <Check className="h-3.5 w-3.5 text-[var(--accent)]" /> : <Link2 className="h-3.5 w-3.5" />}
            {copiedMode === 'link' ? '已复制链接' : '分享本题'}
          </button>
          <button
            type="button"
            onClick={copyMarkdownCard}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            {copiedMode === 'md' ? <Check className="h-3.5 w-3.5 text-[var(--accent)]" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedMode === 'md' ? '已复制卡片' : '复制题解'}
          </button>
          <button
            type="button"
            onClick={handleErrata}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs text-[var(--ink-muted)] hover:text-[var(--amber)]"
          >
            <Flag className="h-3.5 w-3.5" />
            {copiedMode === 'errata' ? '已复制勘误模板' : '反馈勘误'}
          </button>
        </div>
      </div>

      {/* 1. Core Conclusion */}
      <div className="rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)] p-4">
        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
          <CheckCircle2 className="h-4 w-4" />
          <span>1. 核心结论</span>
        </div>
        <MarkdownContent content={question.explanation.conclusion} />
      </div>

      {/* Option-by-option breakdown for choice questions */}
      {question.options && question.options.length > 0 && (
        <div className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] p-4">
          <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
            逐项排错分析
          </div>
          <div className="space-y-2">
            {question.options.map((opt) => {
              const badge =
                opt.verdict === 'correct'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/40'
                  : opt.verdict === 'acceptable'
                  ? 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber)]/40'
                  : opt.verdict === 'survey'
                  ? 'bg-[var(--info-soft)] text-[var(--info)] border-[var(--info)]/30'
                  : 'bg-[var(--bg-surface)] text-[var(--ink-muted)] border-[var(--border-silk)]';
              const label =
                opt.verdict === 'correct'
                  ? '正解'
                  : opt.verdict === 'acceptable'
                  ? '条件成立'
                  : opt.verdict === 'survey'
                  ? '据实选择'
                  : '排除';
              return (
                <div
                  key={opt.key}
                  className="flex items-start gap-2.5 rounded-lg border border-[var(--border-silk)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
                >
                  <span className={`font-mono-tech mt-0.5 shrink-0 rounded border px-1.5 py-0.5 text-xs font-semibold ${badge}`}>
                    {opt.key} · {label}
                  </span>
                  <div className="min-w-0 flex-1 text-[var(--ink-secondary)]">
                    <MarkdownContent content={opt.analysis} inline />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Step-by-step derivation */}
      <div className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-surface)] p-4">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--info)]">
          <Wrench className="h-4 w-4" />
          <span>2. 分步推导 / 执行轨迹</span>
        </div>
        <MarkdownContent content={question.explanation.derivation} />
        {question.explanation.referenceCode && question.type !== 'coding' && (
          <div className="mt-3">
            <MarkdownContent content={`\`\`\`c\n${question.explanation.referenceCode}\n\`\`\``} />
          </div>
        )}
      </div>

      {/* 3 & 4. Pitfalls + Follow-up */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[var(--amber)]/30 bg-[var(--amber-soft)]/70 p-4">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--amber)]">
            <ShieldAlert className="h-4 w-4" />
            <span>3. 常见踩坑与标准边界</span>
          </div>
          <MarkdownContent content={question.explanation.pitfalls} />
        </div>

        <div className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] p-4">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
            <Compass className="h-4 w-4 text-[var(--accent)]" />
            <span>4. 面试延伸与追问</span>
          </div>
          <MarkdownContent content={question.explanation.followUp} />
        </div>
      </div>

      {/* Self-assessment Checklist for non-choice questions */}
      {showChecklist && (
        <div className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
              <ClipboardCheck className="h-4 w-4 text-[var(--accent)]" />
              <span>得分要点自评 Checklist（对照自己的思路勾选）</span>
            </div>
            <span className="font-mono-tech text-xs text-[var(--accent)]">
              {checked.size} / {question.explanation.keyPoints.length}
            </span>
          </div>
          <div className="space-y-2">
            {question.explanation.keyPoints.map((pt, idx) => {
              const isChecked = checked.has(idx);
              return (
                <label
                  key={idx}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-sm transition-colors ${
                    isChecked
                      ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                      : 'border-[var(--border-silk)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => togglePoint(idx)}
                    className="mt-1 h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>{pt}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Mastery Rating Bar (drives SM-2 SRS) */}
      {question.type !== 'survey' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] p-4">
          <div>
            <div className="text-sm font-semibold text-[var(--ink-primary)]">标记本题掌握度（驱动艾宾浩斯复习）</div>
            <div className="text-xs text-[var(--ink-muted)]">
              {progress && progress.attempts > 0
                ? `已练习 ${progress.attempts} 次 · 当前：${
                    progress.mastery === 'mastered'
                      ? '已掌握'
                      : progress.mastery === 'fuzzy'
                      ? '模糊'
                      : '不会（在错题本）'
                  }`
                : '选择最真实的掌握情况，系统将自动安排下次复习时间'}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onRate('unknown')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all ${
                progress?.mastery === 'unknown' && progress.attempts > 0
                  ? 'border-[var(--danger)] bg-[var(--danger)] text-white'
                  : 'border-[var(--danger)]/40 bg-[var(--danger-soft)] text-[var(--danger)] hover:bg-[var(--danger)] hover:text-white'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              不会 · 1天后复习
            </button>
            <button
              type="button"
              onClick={() => onRate('fuzzy')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all ${
                progress?.mastery === 'fuzzy' && progress.attempts > 0
                  ? 'border-[var(--amber)] bg-[var(--amber)] text-white'
                  : 'border-[var(--amber)]/40 bg-[var(--amber-soft)] text-[var(--amber)] hover:bg-[var(--amber)] hover:text-white'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              模糊 · 3天后复习
            </button>
            <button
              type="button"
              onClick={() => onRate('mastered')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all ${
                progress?.mastery === 'mastered' && progress.attempts > 0
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                  : 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              已掌握 · 7天+
            </button>
          </div>
        </div>
      )}

      {/* Personal Note */}
      <div className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-surface)] p-4">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
          <NotebookPen className="h-4 w-4 text-[var(--accent)]" />
          <span>我的备考笔记（自动存本地，支持导出备份）</span>
        </div>
        <textarea
          value={note}
          onChange={(e) => handleNoteChange(e.target.value)}
          onBlur={flushNote}
          rows={2}
          placeholder="记录你的易错点、口诀、芯片手册页码或面试话术..."
          className="w-full resize-y rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
        />
      </div>

      {/* Related questions & external references */}
      {(question.relatedIds.length > 0 || (question.references && question.references.length > 0)) && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
          {question.relatedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span>同类真题举一反三：</span>
              {question.relatedIds.map((rid) => (
                <button
                  key={rid}
                  type="button"
                  onClick={() => onJumpQuestion?.(rid)}
                  className="font-mono-tech rounded-md border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  {rid}
                </button>
              ))}
            </div>
          )}
          {question.references && question.references.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {question.references.map((ref) => (
                <a
                  key={ref.url}
                  href={ref.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--info)] hover:underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  {ref.label}
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
