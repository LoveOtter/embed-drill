import { Code2, Columns2, Copy, Check, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { MarkdownContent } from './MarkdownContent';

interface CodeScratchpadProps {
  questionId: string;
  initialCode?: string;
  referenceCode?: string;
  showComparison: boolean;
  onChange: (code: string) => void;
}

export function CodeScratchpad({
  questionId,
  initialCode = '',
  referenceCode,
  showComparison,
  onChange,
}: CodeScratchpadProps) {
  const [code, setCode] = useState(initialCode);
  const [splitCompare, setSplitCompare] = useState(true);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const latestRef = useRef(code);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Reset only when navigating to a different question (never overwrite mid-typing echoes)
  useEffect(() => {
    setCode(initialCode);
    latestRef.current = initialCode;
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
        onChangeRef.current(latestRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionId]);

  const lines = Math.max(8, code.split('\n').length);

  const handleChange = (val: string) => {
    setCode(val);
    latestRef.current = val;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      onChangeRef.current(val);
    }, 300);
  };

  const flushNow = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
      onChangeRef.current(latestRef.current);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = code.slice(0, start) + '    ' + code.slice(end);
      handleChange(next);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
    }
  };

  const copyRef = async () => {
    if (!referenceCode) return;
    try {
      await navigator.clipboard.writeText(referenceCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--ink-secondary)]">
          <Code2 className="h-4 w-4 text-[var(--accent)]" />
          <span>C / C++ 代码草稿区（自动本地保存，支持 Tab 缩进）</span>
        </div>
        <div className="flex items-center gap-2">
          {showComparison && referenceCode && (
            <button
              type="button"
              onClick={() => setSplitCompare((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              <Columns2 className="h-3.5 w-3.5" />
              {splitCompare ? '左右对照' : '上下对照'}
            </button>
          )}
          {code.trim().length > 0 && (
            <button
              type="button"
              onClick={() => handleChange('')}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-silk)] px-2 py-1 text-xs text-[var(--ink-muted)] hover:text-[var(--danger)]"
              title="清空草稿"
            >
              <RotateCcw className="h-3 w-3" />
              清空
            </button>
          )}
        </div>
      </div>

      <div
        className={`grid gap-3 ${
          showComparison && referenceCode && splitCompare ? 'lg:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        <div className="overflow-hidden rounded-xl border border-[var(--border-silk)] bg-[var(--bg-code)]">
          <div className="flex items-center justify-between border-b border-[var(--border-silk)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
            <span className="font-mono-tech">my_solution.c</span>
            <span className="font-mono-tech">{code.split('\n').length} lines</span>
          </div>
          <div className="flex">
            <div
              aria-hidden="true"
              className="font-mono-tech select-none border-r border-[var(--border-silk)] bg-[var(--bg-elevated)]/60 px-2.5 py-3 text-right text-xs leading-6 text-[var(--ink-muted)]"
            >
              {Array.from({ length: lines }, (_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              value={code}
              onChange={(e) => handleChange(e.target.value)}
              onBlur={flushNow}
              onKeyDown={handleKeyDown}
              spellCheck={false}
              rows={Math.min(18, Math.max(8, lines))}
              placeholder="在此编写你的 C/C++ 参考实现、伪代码或核心逻辑（按 Tab 插入 4 空格）..."
              className="font-mono-tech w-full resize-y bg-transparent p-3 text-xs leading-6 text-[var(--ink-primary)] outline-none placeholder:text-[var(--ink-muted)]/70"
            />
          </div>
        </div>

        {showComparison && referenceCode && (
          <div className="overflow-hidden rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-code)]">
            <div className="flex items-center justify-between border-b border-[var(--border-silk)] bg-[var(--accent-soft)] px-3 py-1.5 text-[11px] font-medium text-[var(--accent)]">
              <span className="font-mono-tech">reference_c17.c · 标准参考实现</span>
              <button
                type="button"
                onClick={copyRef}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-[var(--bg-surface)]/60"
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copied ? '已复制' : '复制代码'}
              </button>
            </div>
            <div className="p-2 [&_.ed-prose_pre]:my-0 [&_.ed-prose_pre]:border-0 [&_.ed-prose_pre]:bg-transparent">
              <MarkdownContent content={`\`\`\`c\n${referenceCode}\n\`\`\``} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
