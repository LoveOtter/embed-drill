import { Keyboard, X } from 'lucide-react';

const SHORTCUTS = [
  { key: 'J / ←', desc: '上一题' },
  { key: 'K / →', desc: '下一题' },
  { key: '1 - 8', desc: '快速选择 A - H 选项' },
  { key: 'Enter', desc: '提交当前选择题 / 填空答案' },
  { key: 'Space', desc: '展开或收起四段式解析' },
  { key: 'O', desc: '打开 / 切换原卷高清题面对比' },
  { key: 'B', desc: '收藏 / 取消收藏本题' },
  { key: '?', desc: '打开 / 关闭快捷键说明' },
];

export function ShortcutModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="键盘快捷键"
    >
      <div
        className="surface-card w-full max-w-md rounded-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <Keyboard className="h-5 w-5 text-[var(--accent)]" />
            <span>全键盘高效刷题快捷键</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-2.5">
          {SHORTCUTS.map((s) => (
            <div
              key={s.key}
              className="flex items-center justify-between border-b border-[var(--border-silk)] pb-2 last:border-0 last:pb-0"
            >
              <span className="text-sm text-[var(--ink-secondary)]">{s.desc}</span>
              <kbd className="font-mono-tech rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-primary)]">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-[var(--ink-muted)]">
          在填空框、代码草稿区、个人笔记或搜索框内打字时，全局快捷键会自动静默，不会误触翻页。
        </p>
      </div>
    </div>
  );
}
