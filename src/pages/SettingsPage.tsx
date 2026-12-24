import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { useProgress } from '../hooks/useProgress';
import { decodeSyncCode, encodeSyncCode, parseJsonBackup } from '../storage/syncCodec';

export function SettingsPage() {
  const { snapshot, updatePreferences, importSnapshot, clearAll } = useProgress();
  const [syncInput, setSyncInput] = useState('');
  const [importMode, setImportMode] = useState<'merge' | 'overwrite'>('merge');
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const generatedCode = encodeSyncCode(snapshot);

  const copySyncCode = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setStatusMsg({ kind: 'err', text: '浏览器拒绝了剪贴板写入，请手动复制上方文本框内容。' });
    }
  };

  const handleApplySyncCode = async () => {
    const res = decodeSyncCode(syncInput);
    if (!res.ok) {
      setStatusMsg({ kind: 'err', text: res.error });
      return;
    }
    await importSnapshot(res.snapshot, importMode);
    setSyncInput('');
    setStatusMsg({
      kind: 'ok',
      text: `同步成功！已${importMode === 'merge' ? '合并' : '覆盖'} ${Object.keys(res.snapshot.progress).length} 条刷题进度记录。`,
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `embeddrill-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = parseJsonBackup(text);
    if (!res.ok) {
      setStatusMsg({ kind: 'err', text: res.error });
    } else {
      await importSnapshot(res.snapshot, importMode);
      setStatusMsg({
        kind: 'ok',
        text: `JSON 备份导入成功（${Object.keys(res.snapshot.progress).length} 条题目进度、${res.snapshot.examHistory.length} 条模考记录）。`,
      });
    }
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="surface-card rounded-2xl p-6">
        <h1 className="text-xl font-bold text-[var(--ink-primary)]">多端同步、备份与刷题偏好</h1>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          本站采用纯静态零后端架构，所有进度、错题本、代码草稿与个人笔记保存在你的浏览器本地（IndexedDB）。可通过紧凑同步码或 JSON 文件在手机和电脑间秒速迁移。
        </p>

        {statusMsg && (
          <div
            role="alert"
            className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
              statusMsg.kind === 'ok'
                ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--danger)]/40 bg-[var(--danger-soft)] text-[var(--danger)]'
            }`}
          >
            {statusMsg.kind === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}
      </div>

      {/* Compact Sync Code */}
      <section className="surface-card space-y-4 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--ink-primary)]">紧凑同步码（跨设备一键粘贴）</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              压缩编码核心刷题掌握度、错题本与收藏状态，方便微信/备忘录互传
            </p>
          </div>
          <button
            type="button"
            onClick={copySyncCode}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
          >
            {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedCode ? '已复制同步码' : '复制我的同步码'}
          </button>
        </div>

        <textarea
          readOnly
          value={generatedCode}
          rows={2}
          className="font-mono-tech w-full rounded-xl border border-[var(--border-silk)] bg-[var(--bg-code)] p-3 text-xs text-[var(--ink-secondary)]"
        />

        <div className="space-y-2.5 border-t border-[var(--border-silk)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[var(--ink-primary)]">从另一台设备恢复同步码</label>
            <div className="flex items-center gap-3 text-xs text-[var(--ink-secondary)]">
              <label className="inline-flex items-center gap-1">
                <input
                  type="radio"
                  name="importMode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                />
                智能合并（推荐）
              </label>
              <label className="inline-flex items-center gap-1">
                <input
                  type="radio"
                  name="importMode"
                  checked={importMode === 'overwrite'}
                  onChange={() => setImportMode('overwrite')}
                />
                完全覆盖
              </label>
            </div>
          </div>

          <textarea
            value={syncInput}
            onChange={(e) => setSyncInput(e.target.value)}
            rows={2}
            placeholder="粘贴 ED1: 开头的同步码..."
            className="font-mono-tech w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
          />
          <button
            type="button"
            onClick={handleApplySyncCode}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-2 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            恢复同步码
          </button>
        </div>
      </section>

      {/* Full JSON Backup */}
      <section className="surface-card space-y-3 rounded-2xl p-6">
        <h2 className="text-base font-bold text-[var(--ink-primary)]">完整 JSON 档案备份（含代码草稿、个人笔记与模考记录）</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)]"
          >
            <Download className="h-4 w-4" />
            导出完整 .json 备份
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)]"
          >
            <Upload className="h-4 w-4" />
            导入 .json 备份
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={handleImportJson} className="hidden" />
        </div>
      </section>

      {/* Practice Preferences */}
      <section className="surface-card space-y-4 rounded-2xl p-6">
        <h2 className="text-base font-bold text-[var(--ink-primary)]">刷题习惯与协作配置</h2>

        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-4 py-3">
          <div>
            <div className="text-sm font-medium text-[var(--ink-primary)]">单选题点击即判分</div>
            <div className="text-xs text-[var(--ink-muted)]">关闭后，单选题也需先选定再点击「确认提交」</div>
          </div>
          <input
            type="checkbox"
            checked={snapshot.preferences.instantGradeSingle}
            onChange={(e) => updatePreferences({ instantGradeSingle: e.target.checked })}
            className="h-4 w-4 accent-[var(--accent)]"
          />
        </label>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
            GitHub 仓库地址（可选，填了之后点「反馈勘误」可直接跳转预填 Issue）
          </label>
          <input
            type="url"
            value={snapshot.preferences.errataRepoUrl}
            onChange={(e) => updatePreferences({ errataRepoUrl: e.target.value })}
            placeholder="https://github.com/your-name/embed-drill"
            className="font-mono-tech w-full rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
          />
        </div>
      </section>

      {/* Danger Zone */}
      <section className="surface-card rounded-2xl border-[var(--danger)]/35 p-6">
        <h2 className="text-sm font-bold text-[var(--danger)]">清空本地学习数据</h2>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          建议清空前先导出一次 JSON 备份。此操作仅影响当前浏览器数据。
        </p>
        <div className="mt-3">
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--danger)]/50 bg-[var(--danger-soft)] px-4 py-2 text-xs font-semibold text-[var(--danger)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              清空全部刷题记录
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await clearAll();
                  setConfirmClear(false);
                  setStatusMsg({ kind: 'ok', text: '本地数据已清空。' });
                }}
                className="rounded-xl bg-[var(--danger)] px-4 py-2 text-xs font-semibold text-white"
              >
                确认永久清空
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-xl border border-[var(--border-silk)] px-4 py-2 text-xs text-[var(--ink-secondary)]"
              >
                取消
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
