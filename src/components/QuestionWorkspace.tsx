import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Maximize2,
  Send,
  Star,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { checkFillText, gradeChoice, type ChoiceGradeResult } from '../engine/grading';
import { useProgress } from '../hooks/useProgress';
import {
  DOMAIN_META,
  QUESTION_TYPE_LABEL,
  type MasteryLevel,
  type Question,
} from '../types/question';
import { CodeScratchpad } from './CodeScratchpad';
import { ExamImageLightbox } from './ExamImageLightbox';
import { ExplanationPanel } from './ExplanationPanel';
import { MarkdownContent } from './MarkdownContent';

interface QuestionWorkspaceProps {
  question: Question;
  onPrev?: () => void;
  onNext?: () => void;
  onJumpQuestion?: (id: string) => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  /** When true, hides explanations and stores answers via exam callback instead */
  examMode?: boolean;
  examAnswer?: { choices?: string[]; text?: string };
  onExamAnswerChange?: (answer: { choices?: string[]; text?: string }) => void;
}

const CONTROVERSY_LABEL = {
  standard_diff: '标准/平台差异',
  exam_typo: '原卷措辞/语法瑕疵',
  dual_key: '存在双解/前提依赖',
  no_valid_option: 'C17 无标准合法解 (UB)',
  cropped: '原卷照片存在裁切',
};

function isEditableTarget(el: EventTarget | null): boolean {
  const node = el as HTMLElement | null;
  if (!node) return false;
  const tag = node.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || node.isContentEditable;
}

export function QuestionWorkspace({
  question,
  onPrev,
  onNext,
  onJumpQuestion,
  hasPrev = false,
  hasNext = false,
  examMode = false,
  examAnswer,
  onExamAnswerChange,
}: QuestionWorkspaceProps) {
  const {
    snapshot,
    rateQuestion,
    toggleBookmark,
    saveNote,
    saveDraft,
    saveChecklist,
    markSurveyDone,
  } = useProgress();

  const progress = snapshot.progress[question.id];
  const instantSingle = snapshot.preferences.instantGradeSingle;

  const [selected, setSelected] = useState<string[]>([]);
  const [gradeResult, setGradeResult] = useState<ChoiceGradeResult | null>(null);
  const [fillInput, setFillInput] = useState('');
  const [fillFeedback, setFillFeedback] = useState<{ hasAutoKey: boolean; matched: boolean } | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [showSplitImage, setShowSplitImage] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxImages, setLightboxImages] = useState<string[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState(0);

  // Reset per-question ephemeral state when question changes
  useEffect(() => {
    if (examMode) {
      setSelected(examAnswer?.choices ?? []);
      setFillInput(examAnswer?.text ?? '');
      setGradeResult(null);
      setFillFeedback(null);
      setShowExplanation(false);
    } else {
      setSelected([]);
      setGradeResult(null);
      setFillInput(progress?.fillAnswer ?? '');
      setFillFeedback(null);
      setShowExplanation(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id, examMode]);

  const submitChoice = useCallback(
    (keysToGrade: string[]) => {
      if (keysToGrade.length === 0) return;
      if (examMode) {
        onExamAnswerChange?.({ choices: keysToGrade });
        return;
      }
      const res = gradeChoice(question, keysToGrade);
      setGradeResult(res);
      setShowExplanation(true);
      if (res.verdict === 'survey') {
        markSurveyDone(question.id, keysToGrade);
      } else if (res.verdict === 'controversy_info') {
        rateQuestion(question.id, 'fuzzy', { lastChoice: keysToGrade, inWrongBook: false });
      } else if (res.verdict === 'correct' || res.verdict === 'acceptable') {
        rateQuestion(question.id, 'mastered', { lastChoice: keysToGrade });
      } else {
        rateQuestion(question.id, 'unknown', { lastChoice: keysToGrade, inWrongBook: true });
      }
    },
    [examMode, markSurveyDone, onExamAnswerChange, question, rateQuestion]
  );

  const handleOptionClick = useCallback(
    (key: string) => {
      if (!examMode && gradeResult && question.type !== 'survey') return;

      if (question.type === 'multi' || question.type === 'survey') {
        setSelected((prev) => {
          const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
          if (examMode) onExamAnswerChange?.({ choices: next });
          return next;
        });
        return;
      }

      // Single choice
      const next = [key];
      setSelected(next);
      if (examMode) {
        onExamAnswerChange?.({ choices: next });
        return;
      }
      if (instantSingle) {
        submitChoice(next);
      }
    },
    [examMode, gradeResult, instantSingle, onExamAnswerChange, question.type, submitChoice]
  );

  const submitFill = useCallback(() => {
    if (examMode) {
      onExamAnswerChange?.({ text: fillInput });
      return;
    }
    const res = checkFillText(question, fillInput);
    setFillFeedback({ hasAutoKey: res.hasAutoKey, matched: res.matched });
    setShowExplanation(true);
    if (res.hasAutoKey && fillInput.trim()) {
      rateQuestion(question.id, res.matched ? 'mastered' : 'unknown', {
        fillAnswer: fillInput,
        inWrongBook: !res.matched,
      });
    }
  }, [examMode, fillInput, onExamAnswerChange, question, rateQuestion]);

  const openLightbox = (imgs: string[], startIdx = 0) => {
    if (imgs.length === 0) return;
    setLightboxImages(imgs);
    setLightboxIdx(startIdx);
    setLightboxOpen(true);
  };

  // Global keyboard shortcuts (strictly ignoring inputs/textareas/contenteditable - Review Focus #3)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (lightboxOpen) return;
      if (isEditableTarget(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if ((k === 'j' || e.key === 'ArrowLeft') && hasPrev && onPrev) {
        e.preventDefault();
        onPrev();
      } else if ((k === 'k' || e.key === 'ArrowRight') && hasNext && onNext) {
        e.preventDefault();
        onNext();
      } else if (e.key === ' ' && !examMode) {
        e.preventDefault();
        setShowExplanation((v) => !v);
      } else if (k === 'o' && question.originalImages.length > 0) {
        e.preventDefault();
        if (window.innerWidth >= 1024) {
          setShowSplitImage((v) => !v);
        } else {
          openLightbox(question.originalImages, 0);
        }
      } else if (k === 'b') {
        e.preventDefault();
        toggleBookmark(question.id);
      } else if (e.key === 'Enter' && question.options && selected.length > 0 && !gradeResult) {
        e.preventDefault();
        submitChoice(selected);
      } else if (/^[1-8]$/.test(e.key) && question.options) {
        const idx = Number(e.key) - 1;
        if (idx < question.options.length) {
          e.preventDefault();
          handleOptionClick(question.options[idx].key);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    examMode,
    gradeResult,
    handleOptionClick,
    hasNext,
    hasPrev,
    lightboxOpen,
    onNext,
    onPrev,
    question.id,
    question.options,
    question.originalImages,
    selected,
    submitChoice,
    toggleBookmark,
  ]);

  const isChoice = question.type === 'single' || question.type === 'multi' || question.type === 'survey';
  const isFillLike = question.type === 'fill' || question.type === 'code_output';
  const isCoding = question.type === 'coding';
  const domainInfo = DOMAIN_META[question.domain];

  const handleRate = (rating: MasteryLevel) => {
    rateQuestion(question.id, rating);
  };

  return (
    <div className={`grid gap-6 ${showSplitImage && question.originalImages.length > 0 ? 'lg:grid-cols-12' : 'grid-cols-1'}`}>
      <article
        className={`surface-card rounded-2xl p-5 sm:p-7 ${
          showSplitImage && question.originalImages.length > 0 ? 'lg:col-span-7' : ''
        }`}
      >
        {/* Header Metadata Bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-silk)] pb-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="silk-badge rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-bold text-[var(--accent)]">
              P{question.paperId} · Q{String(question.indexInPaper).padStart(2, '0')}
            </span>
            <span className="rounded-md border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-2 py-0.5 text-xs font-medium text-[var(--ink-primary)]">
              {QUESTION_TYPE_LABEL[question.type]}
            </span>
            <span
              className="rounded-md px-2 py-0.5 text-xs font-medium"
              style={{ backgroundColor: `${domainInfo.color}18`, color: domainInfo.color }}
            >
              {question.topicName}
            </span>
            <span className="inline-flex items-center gap-0.5 text-xs text-[var(--amber)]" title={`难度 ${question.difficulty}/3`}>
              {Array.from({ length: 3 }, (_, i) => (
                <Star
                  key={i}
                  className={`h-3.5 w-3.5 ${
                    i < question.difficulty ? 'fill-[var(--amber)] text-[var(--amber)]' : 'text-[var(--border-strong)]'
                  }`}
                />
              ))}
            </span>
            {question.sectionLabel && (
              <span className="text-xs text-[var(--ink-muted)]">· {question.sectionLabel}</span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {question.originalImages.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setShowSplitImage((v) => !v)}
                  className={`hidden items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors lg:inline-flex ${
                    showSplitImage
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-silk)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                  title="分屏对照原卷题面 (O)"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  原卷对比
                </button>
                <button
                  type="button"
                  onClick={() => openLightbox(question.originalImages, 0)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  title="全屏放大原卷题面"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span className="lg:hidden">查看原卷</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => toggleBookmark(question.id)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                progress?.bookmarked
                  ? 'border-[var(--amber)] bg-[var(--amber-soft)] text-[var(--amber)]'
                  : 'border-[var(--border-silk)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
              title="收藏本题 (B)"
              aria-label="收藏本题"
            >
              {progress?.bookmarked ? (
                <BookmarkCheck className="h-3.5 w-3.5" />
              ) : (
                <Bookmark className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Title & Controversy Banner */}
        <h1 className="mb-3 text-lg font-bold tracking-tight text-[var(--ink-primary)] sm:text-xl">
          {question.title}
        </h1>

        {question.controversy && !examMode && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[var(--amber)]/40 bg-[var(--amber-soft)] px-3.5 py-2.5 text-xs text-[var(--ink-primary)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--amber)]" />
            <div>
              <span className="font-semibold text-[var(--amber)]">
                [{CONTROVERSY_LABEL[question.controversy.kind]}]
              </span>{' '}
              <MarkdownContent content={question.controversy.note} inline className="text-xs" />
            </div>
          </div>
        )}

        {/* Stem */}
        <div className="mb-5">
          <MarkdownContent content={question.stem} className="text-[0.98rem]" />
        </div>

        {/* Direct Diagram Images (e.g. circuit/waveform/timing diagrams) */}
        {question.stemImages.length > 0 && (
          <div className="mb-5 grid gap-3 sm:grid-cols-2">
            {question.stemImages.map((img, idx) => (
              <button
                key={img}
                type="button"
                onClick={() => openLightbox(question.stemImages, idx)}
                className="group relative overflow-hidden rounded-xl border border-[var(--border-silk)] bg-white p-2 text-left transition-all hover:border-[var(--accent)]"
              >
                <img
                  src={`./${img}`}
                  alt={`${question.id} 题图 ${idx + 1}`}
                  loading="lazy"
                  className="mx-auto max-h-72 w-auto rounded object-contain"
                />
                <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-0.5 text-[11px] text-white opacity-85 group-hover:opacity-100">
                  <Maximize2 className="h-3 w-3" /> 点击放大
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Interactive Surface 1: Single / Multi / Survey Choice */}
        {isChoice && question.options && (
          <div className="space-y-2.5">
            {question.type === 'multi' && (
              <p className="text-xs font-medium text-[var(--info)]">多选题：可选择多个选项后点击「确认提交」</p>
            )}
            {question.type === 'survey' && (
              <p className="text-xs font-medium text-[var(--info)]">开放式经历参考题：按实际情况勾选体验，不判错</p>
            )}
            {question.options.map((opt) => {
              const isSelected = selected.includes(opt.key);
              const revealed = !examMode && gradeResult !== null;
              let cardCls =
                'border-[var(--border-silk)] bg-[var(--bg-elevated)] hover:border-[var(--accent)]/60 hover:bg-[var(--bg-surface)]';
              if (revealed) {
                if (opt.verdict === 'correct') {
                  cardCls = 'border-[var(--accent)] bg-[var(--accent-soft)]';
                } else if (opt.verdict === 'acceptable' && isSelected) {
                  cardCls = 'border-[var(--amber)] bg-[var(--amber-soft)]';
                } else if (isSelected && opt.verdict === 'wrong' && gradeResult.verdict === 'wrong') {
                  cardCls = 'border-[var(--danger)] bg-[var(--danger-soft)]';
                } else if (isSelected) {
                  cardCls = 'border-[var(--info)] bg-[var(--info-soft)]';
                }
              } else if (isSelected) {
                cardCls = 'border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]/30';
              }

              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleOptionClick(opt.key)}
                  className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left transition-all ${cardCls}`}
                >
                  <span
                    className={`font-mono-tech mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-bold ${
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {opt.key}
                  </span>
                  <div className="min-w-0 flex-1 text-sm text-[var(--ink-primary)]">
                    <MarkdownContent content={opt.text} inline />
                  </div>
                </button>
              );
            })}

            {!examMode && gradeResult && (
              <div
                className={`mt-3 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium ${
                  gradeResult.verdict === 'correct'
                    ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                    : gradeResult.verdict === 'wrong'
                    ? 'border-[var(--danger)]/40 bg-[var(--danger-soft)] text-[var(--danger)]'
                    : 'border-[var(--amber)]/40 bg-[var(--amber-soft)] text-[var(--amber)]'
                }`}
              >
                {gradeResult.verdict === 'correct' ? (
                  <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
                ) : gradeResult.verdict === 'wrong' ? (
                  <XCircle className="h-4.5 w-4.5 shrink-0" />
                ) : (
                  <AlertTriangle className="h-4.5 w-4.5 shrink-0" />
                )}
                <span>{gradeResult.message}</span>
              </div>
            )}

            {!examMode && !gradeResult && (question.type === 'multi' || question.type === 'survey' || !instantSingle) && (
              <div className="pt-2">
                <button
                  type="button"
                  disabled={selected.length === 0}
                  onClick={() => submitChoice(selected)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-45"
                >
                  <Send className="h-4 w-4" />
                  {question.type === 'survey' ? '标记已阅并查看建议' : '确认提交 (Enter)'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Interactive Surface 2: Fill / Code Output */}
        {isFillLike && (
          <div className="space-y-3">
            <label className="block text-xs font-medium text-[var(--ink-secondary)]">
              写下你的答案（支持十六进制 / 数值 / 表达式，按 Enter 核对）
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={fillInput}
                onChange={(e) => {
                  setFillInput(e.target.value);
                  if (examMode) onExamAnswerChange?.({ text: e.target.value });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !examMode) {
                    e.preventDefault();
                    submitFill();
                  }
                }}
                placeholder="例如：0x18、1<=a && a<=10、4, 10 ..."
                className="font-mono-tech flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
              />
              {!examMode && (
                <button
                  type="button"
                  onClick={submitFill}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
                >
                  <Send className="h-4 w-4" />
                  核对答案
                </button>
              )}
            </div>
            {!examMode && fillFeedback && fillFeedback.hasAutoKey && fillInput.trim() && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium ${
                  fillFeedback.matched
                    ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--amber)]/40 bg-[var(--amber-soft)] text-[var(--amber)]'
                }`}
              >
                {fillFeedback.matched ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    自动比对命中参考答案！请对照下方推导确认细节。
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4" />
                    与自动比对参考串不完全一致（可能格式不同），请以解析和得分要点自评为准。
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Interactive Surface 3: Coding Scratchpad */}
        {isCoding && (
          <CodeScratchpad
            questionId={question.id}
            initialCode={examMode ? examAnswer?.text ?? '' : progress?.draftCode ?? ''}
            referenceCode={question.explanation.referenceCode}
            showComparison={!examMode && showExplanation}
            onChange={(val) => {
              if (examMode) onExamAnswerChange?.({ text: val });
              else saveDraft(question.id, val);
            }}
          />
        )}

        {/* Interactive Surface 4: Circuit / Short Answer / Translation */}
        {!isChoice && !isFillLike && !isCoding && (
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--ink-secondary)]">
              思考草稿区（先列出关键公式、寄存器流程或译文，再揭晓解析对照自评）
            </label>
            <textarea
              value={examMode ? examAnswer?.text ?? '' : progress?.draftCode ?? ''}
              onChange={(e) => {
                if (examMode) onExamAnswerChange?.({ text: e.target.value });
                else saveDraft(question.id, e.target.value);
              }}
              rows={4}
              placeholder="在此写下你的推导过程、关键要点或译文草稿..."
              className="w-full resize-y rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] p-3.5 text-sm text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
            />
          </div>
        )}

        {/* Reveal Explanation Toggle + Prev/Next Navigation */}
        {!examMode && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-silk)] pt-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!hasPrev}
                onClick={onPrev}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                上一题 (J)
              </button>
              <button
                type="button"
                disabled={!hasNext}
                onClick={onNext}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-40"
              >
                下一题 (K)
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowExplanation((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                showExplanation
                  ? 'border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]'
                  : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]'
              }`}
            >
              {showExplanation ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {showExplanation ? '收起解析 (Space)' : '揭晓解析 (Space)'}
            </button>
          </div>
        )}

        {/* Four-Part Explanation Panel */}
        {!examMode && showExplanation && (
          <ExplanationPanel
            question={question}
            progress={progress}
            errataRepoUrl={snapshot.preferences.errataRepoUrl}
            onRate={handleRate}
            onToggleChecklist={(pts) => saveChecklist(question.id, pts)}
            onSaveNote={(txt) => saveNote(question.id, txt)}
            onJumpQuestion={onJumpQuestion}
          />
        )}
      </article>

      {/* Optional Desktop Split-Pane Original Exam Image */}
      {showSplitImage && question.originalImages.length > 0 && (
        <aside className="surface-card sticky top-20 hidden h-fit max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl p-4 lg:col-span-5 lg:block">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--border-silk)] pb-2.5">
            <span className="font-mono-tech text-xs font-semibold text-[var(--accent)]">
              原卷高清扫描对照 ({question.originalImages.length} 张)
            </span>
            <button
              type="button"
              onClick={() => openLightbox(question.originalImages, 0)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-silk)] px-2 py-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              全屏缩放
            </button>
          </div>
          <div className="space-y-3">
            {question.originalImages.map((img, idx) => (
              <div key={img} className="overflow-hidden rounded-xl border border-[var(--border-silk)] bg-white p-1.5">
                <img
                  src={`./${img}`}
                  alt={`${question.id} 原卷 ${idx + 1}`}
                  loading="lazy"
                  onClick={() => openLightbox(question.originalImages, idx)}
                  className="w-full cursor-zoom-in rounded object-contain"
                />
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-[var(--ink-muted)]">
            注：原卷上的手写批注来自历年考生，可能与标准解析不同，请以左侧审核后的解析为准。
          </p>
        </aside>
      )}

      <ExamImageLightbox
        images={lightboxImages}
        open={lightboxOpen}
        initialIndex={lightboxIdx}
        title={`${question.id} · ${question.title}`}
        onClose={() => setLightboxOpen(false)}
      />
    </div>
  );
}
