import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flag,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MarkdownContent } from '../components/MarkdownContent';
import { QuestionWorkspace } from '../components/QuestionWorkspace';
import { computeDomainScores, generateExam, type ExamMode, type GeneratedExam } from '../engine/examGenerator';
import { gradeChoice } from '../engine/grading';
import { useBank } from '../hooks/useBank';
import { useProgress } from '../hooks/useProgress';
import { DOMAIN_META, QUESTION_TYPE_LABEL, type DomainId, type ExamRecord } from '../types/question';

function formatClock(sec: number): string {
  const clamped = Math.max(0, sec);
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ExamPage() {
  const { papers, questions, byId } = useBank();
  const { snapshot, addExamRecord, addBatchToWrongBook } = useProgress();

  const [stage, setStage] = useState<'setup' | 'active' | 'report'>('setup');
  const [selectedMode, setSelectedMode] = useState<ExamMode>('comprehensive');
  const [selectedPaperId, setSelectedPaperId] = useState<string>('08');
  const [customMinutes, setCustomMinutes] = useState<number>(40);

  const [exam, setExam] = useState<GeneratedExam | null>(null);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { choices?: string[]; text?: string }>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());

  // Subjective self-score on report screen: 1 = mastered/full, 0.5 = partial, 0 = wrong
  const [subScores, setSubScores] = useState<Record<string, number>>({});
  const [importedWrong, setImportedWrong] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);

  // Pure countdown tick only (never calls finishExam inside state updater)
  useEffect(() => {
    if (stage !== 'active') return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [stage, exam]);

  // Trigger timeout submission cleanly from effect with latest answers closure
  useEffect(() => {
    if (stage === 'active' && exam && remainingSec === 0) {
      finishExam(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, exam, remainingSec]);

  const startExam = () => {
    const gen = generateExam(selectedMode, questions, snapshot.progress, {
      paperId: selectedPaperId,
      count: selectedMode === 'comprehensive' ? 20 : 15,
      durationSec: customMinutes * 60,
    });
    setExam(gen);
    setActiveRecordId(`exam-${Date.now()}`);
    setCurrentIdx(0);
    setRemainingSec(gen.durationSec);
    setAnswers({});
    setFlagged(new Set());
    setSubScores({});
    setImportedWrong(false);
    setStage('active');
    if (typeof window.scrollTo === 'function') {
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {
        // ignore jsdom unimplemented scrollTo
      }
    }
  };

  const examQuestions = useMemo(
    () => (exam ? exam.questionIds.map((id) => byId[id]).filter(Boolean) : []),
    [byId, exam]
  );

  const evaluation = useMemo(() => {
    if (!exam) return null;
    let objCorrect = 0;
    let objTotal = 0;
    let subEarned = 0;
    let subTotal = 0;
    const earnedById: Record<string, number> = {};
    const wrongIds: string[] = [];

    for (const q of examQuestions) {
      const ans = answers[q.id];
      if (q.type === 'single' || q.type === 'multi') {
        objTotal += 1;
        const res = gradeChoice(q, ans?.choices ?? []);
        if (res.verdict === 'correct' || res.verdict === 'acceptable' || res.verdict === 'controversy_info') {
          objCorrect += 1;
          earnedById[q.id] = 1;
        } else {
          earnedById[q.id] = 0;
          wrongIds.push(q.id);
        }
      } else if (q.type !== 'survey') {
        subTotal += 1;
        const score = subScores[q.id] ?? 0;
        subEarned += score;
        earnedById[q.id] = score;
        if (score < 1) {
          wrongIds.push(q.id);
        }
      }
    }

    const totalPossible = objTotal + subTotal;
    const totalEarned = objCorrect + subEarned;
    const scorePercent = totalPossible > 0 ? Math.round((totalEarned / totalPossible) * 100) : 0;
    const domainScores = computeDomainScores(examQuestions, earnedById);

    return {
      objCorrect,
      objTotal,
      subEarned,
      subTotal,
      scorePercent,
      domainScores,
      wrongIds,
    };
  }, [answers, exam, examQuestions, subScores]);

  const persistExamRecord = (
    remSec: number,
    nextSubScores: Record<string, number>,
    recordId: string
  ) => {
    if (!exam) return;
    let objCorrect = 0;
    let objTotal = 0;
    let subEarned = 0;
    let subTotal = 0;
    const earnedById: Record<string, number> = {};
    for (const q of examQuestions) {
      if (q.type === 'single' || q.type === 'multi') {
        objTotal += 1;
        const res = gradeChoice(q, answers[q.id]?.choices ?? []);
        const ok = res.verdict === 'correct' || res.verdict === 'acceptable' || res.verdict === 'controversy_info';
        if (ok) objCorrect += 1;
        earnedById[q.id] = ok ? 1 : 0;
      } else if (q.type !== 'survey') {
        subTotal += 1;
        const s = nextSubScores[q.id] ?? 0;
        subEarned += s;
        earnedById[q.id] = s;
      }
    }
    const totalPossible = objTotal + subTotal;
    const totalEarned = objCorrect + subEarned;
    const rec: ExamRecord = {
      id: recordId,
      mode: exam.mode,
      title: exam.title,
      createdAt: Date.now(),
      durationSec: exam.durationSec,
      elapsedSec: Math.max(1, exam.durationSec - remSec),
      questionIds: exam.questionIds,
      scorePercent: totalPossible > 0 ? Math.round((totalEarned / totalPossible) * 100) : 0,
      objectiveCorrect: objCorrect,
      objectiveTotal: objTotal,
      subjectiveScore: subEarned,
      subjectiveTotal: subTotal,
      domainScores: computeDomainScores(examQuestions, earnedById),
    };
    addExamRecord(rec);
  };

  const finishExam = (remSec = remainingSec) => {
    if (!exam) return;
    const rid = activeRecordId ?? `exam-${Date.now()}`;
    setActiveRecordId(rid);
    setStage('report');
    if (typeof window.scrollTo === 'function') {
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {
        // ignore jsdom
      }
    }
    persistExamRecord(remSec, subScores, rid);
  };

  const copyBattleReport = async () => {
    if (!exam || !evaluation) return;
    const domainLines = (Object.keys(DOMAIN_META) as DomainId[])
      .filter((d) => evaluation.domainScores[d].total > 0)
      .map((d) => {
        const st = evaluation.domainScores[d];
        return `- ${DOMAIN_META[d].label}：${st.earned.toFixed(1)} / ${st.total}`;
      });
    const text = [
      `## EmbedDrill 模拟笔试战报 · ${exam.title}`,
      `- 综合得分：**${evaluation.scorePercent}%**（客观题 ${evaluation.objCorrect}/${evaluation.objTotal}，主观自评 ${evaluation.subEarned}/${evaluation.subTotal}）`,
      `- 用时：${formatClock(exam.durationSec - remainingSec)} / ${formatClock(exam.durationSec)}`,
      '',
      '### 五大知识域表现',
      ...domainLines,
      '',
      evaluation.wrongIds.length > 0
        ? `待复盘题号：${evaluation.wrongIds.join(', ')}`
        : '全卷无错题，状态拉满！',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      // ignore
    }
  };

  if (stage === 'setup') {
    return (
      <div className="space-y-6">
        <div className="surface-card rounded-2xl p-6 sm:p-8">
          <div className="mb-6">
            <span className="silk-badge rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)]">
              TIMED SIMULATION ARENA
            </span>
            <h1 className="mt-3 text-2xl font-bold text-[var(--ink-primary)]">嵌入式限时模拟考场</h1>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              模拟真实笔试环境：全程隐藏解析、倒计时提醒、答题卡标旗，交卷后生成五大知识域诊断报告。
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {(
              [
                {
                  mode: 'comprehensive' as const,
                  title: '大厂综合模拟（20 题）',
                  desc: '按真实秋招/社招嵌入式笔试权重自动抽题：C 核心 + 指针 + 外设/RTOS + 硬件 + 编程大题。',
                  icon: Sparkles,
                  defaultMin: 40,
                },
                {
                  mode: 'paper' as const,
                  title: '26 套真卷原卷还原',
                  desc: '任选一套真实公司完整笔试卷，严格按照原卷题序限时演练。',
                  icon: Award,
                  defaultMin: 35,
                },
                {
                  mode: 'weak_spot' as const,
                  title: '薄弱项靶向突击（15 题）',
                  desc: '优先从你的错题本、模糊题与未刷题中抽题，考前精准查漏补缺。',
                  icon: Target,
                  defaultMin: 30,
                },
              ] as const
            ).map((card) => {
              const Icon = card.icon;
              const active = selectedMode === card.mode;
              return (
                <button
                  key={card.mode}
                  type="button"
                  onClick={() => {
                    setSelectedMode(card.mode);
                    setCustomMinutes(card.defaultMin);
                  }}
                  className={`rounded-2xl border p-5 text-left transition-all ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]/30'
                      : 'border-[var(--border-silk)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <Icon className={`h-5 w-5 ${active ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'}`} />
                  <h2 className="mt-3 text-base font-bold text-[var(--ink-primary)]">{card.title}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">{card.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-end gap-4 border-t border-[var(--border-silk)] pt-5">
            {selectedMode === 'paper' && (
              <div className="min-w-[260px] flex-1">
                <label className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                  选择真卷
                </label>
                <select
                  value={selectedPaperId}
                  onChange={(e) => setSelectedPaperId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                >
                  {papers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullTitle}（{p.questionCount} 题）
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                限时（分钟）
              </label>
              <input
                type="number"
                min={5}
                max={120}
                value={customMinutes}
                onChange={(e) => setCustomMinutes(Math.max(5, Math.min(120, Number(e.target.value) || 30)))}
                className="font-mono-tech w-28 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <button
              type="button"
              disabled={questions.length === 0}
              onClick={startExam}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              <Play className="h-4 w-4 fill-current" />
              立即开考
            </button>
          </div>
        </div>

        {/* Past Exam History */}
        {snapshot.examHistory.length > 0 && (
          <div className="surface-card rounded-2xl p-5">
            <h3 className="mb-3 text-sm font-bold text-[var(--ink-primary)]">历史模拟考记录</h3>
            <div className="space-y-2">
              {snapshot.examHistory.slice(0, 8).map((rec) => (
                <div
                  key={rec.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[var(--ink-primary)]">{rec.title}</span>
                    <span className="ml-2 text-[var(--ink-muted)]">
                      {new Date(rec.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="font-mono-tech flex items-center gap-3">
                    <span className="text-[var(--ink-secondary)]">用时 {formatClock(rec.elapsedSec)}</span>
                    <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-bold text-[var(--accent)]">
                      客观 {rec.objectiveCorrect}/{rec.objectiveTotal}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (stage === 'active' && exam && examQuestions[currentIdx]) {
    const q = examQuestions[currentIdx];
    const isFlagged = flagged.has(q.id);
    const urgent = remainingSec <= 180;

    return (
      <div className="space-y-4">
        <div className="surface-card sticky top-16 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
          <div>
            <div className="text-sm font-bold text-[var(--ink-primary)]">{exam.title}</div>
            <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
              第 {currentIdx + 1} / {examQuestions.length} 题 · 已作答 {Object.keys(answers).length} 题
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`font-mono-tech inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-bold ${
                urgent
                  ? 'border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]'
                  : 'border-[var(--border-silk)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]'
              }`}
            >
              <Clock className="h-4 w-4" />
              {formatClock(remainingSec)}
            </div>

            <button
              type="button"
              onClick={() =>
                setFlagged((prev) => {
                  const next = new Set(prev);
                  if (next.has(q.id)) next.delete(q.id);
                  else next.add(q.id);
                  return next;
                })
              }
              className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium ${
                isFlagged
                  ? 'border-[var(--amber)] bg-[var(--amber-soft)] text-[var(--amber)]'
                  : 'border-[var(--border-silk)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              {isFlagged ? '已标旗' : '标旗'}
            </button>

            <button
              type="button"
              onClick={() => finishExam()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
            >
              <Send className="h-3.5 w-3.5" />
              交卷并出报告
            </button>
          </div>
        </div>

        {/* Question Palette */}
        <div className="surface-card flex flex-wrap gap-1.5 rounded-xl p-3">
          {examQuestions.map((item, idx) => {
            const ans = answers[item.id];
            const answered = Boolean((ans?.choices && ans.choices.length > 0) || ans?.text?.trim());
            const flg = flagged.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                className={`font-mono-tech relative h-8 w-8 rounded-lg border text-xs font-medium ${
                  idx === currentIdx
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                    : answered
                    ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-silk)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
                }`}
              >
                {idx + 1}
                {flg && (
                  <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-[var(--amber)]" />
                )}
              </button>
            );
          })}
        </div>

        <QuestionWorkspace
          question={q}
          examMode
          examAnswer={answers[q.id]}
          onExamAnswerChange={(val) =>
            setAnswers((prev) => ({
              ...prev,
              [q.id]: { ...prev[q.id], ...val },
            }))
          }
          hasPrev={currentIdx > 0}
          hasNext={currentIdx < examQuestions.length - 1}
          onPrev={() => setCurrentIdx((i) => Math.max(0, i - 1))}
          onNext={() => setCurrentIdx((i) => Math.min(examQuestions.length - 1, i + 1))}
        />

        <div className="flex items-center justify-between">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-medium disabled:opacity-40"
          >
            ← 上一题
          </button>
          <button
            type="button"
            disabled={currentIdx === examQuestions.length - 1}
            onClick={() => setCurrentIdx((i) => Math.min(examQuestions.length - 1, i + 1))}
            className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-medium disabled:opacity-40"
          >
            下一题 →
          </button>
        </div>
      </div>
    );
  }

  // Stage === 'report'
  return (
    <div className="space-y-6">
      {exam && evaluation && (
        <>
          <div className="surface-card rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="silk-badge text-xs font-semibold text-[var(--accent)]">EXAM DIAGNOSTIC REPORT</span>
                <h1 className="mt-1 text-2xl font-bold text-[var(--ink-primary)]">{exam.title} · 成绩诊断</h1>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  主观题（填空/编程/电路/简答）请在下方对照核心结论快速自评（完全对 / 半对 / 不会），系统实时更新总分与领域分布。
                </p>
              </div>
              <div className="text-right">
                <div className="font-mono-tech text-4xl font-bold text-[var(--accent)]">
                  {evaluation.scorePercent}%
                </div>
                <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                  客观 {evaluation.objCorrect}/{evaluation.objTotal} · 主观 {evaluation.subEarned}/{evaluation.subTotal}
                </div>
              </div>
            </div>

            {/* Domain Breakdown Bars */}
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {(Object.keys(DOMAIN_META) as DomainId[]).map((d) => {
                const st = evaluation.domainScores[d];
                if (st.total === 0) return null;
                const pct = Math.round((st.earned / st.total) * 100);
                return (
                  <div key={d} className="rounded-xl border border-[var(--border-silk)] bg-[var(--bg-elevated)] p-3">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span>{DOMAIN_META[d].short}</span>
                      <span className="font-mono-tech font-bold">{pct}%</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--border-silk)]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: DOMAIN_META[d].color }}
                      />
                    </div>
                    <div className="font-mono-tech mt-1 text-[11px] text-[var(--ink-muted)]">
                      {st.earned.toFixed(1)} / {st.total} 题
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[var(--border-silk)] pt-4">
              {evaluation.wrongIds.length > 0 && (
                <button
                  type="button"
                  disabled={importedWrong}
                  onClick={async () => {
                    await addBatchToWrongBook(evaluation.wrongIds);
                    setImportedWrong(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--danger)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {importedWrong
                    ? `已将 ${evaluation.wrongIds.length} 道薄弱题加入复习队列`
                    : `一键导入 ${evaluation.wrongIds.length} 道错题/待巩固题到错题本`}
                </button>
              )}
              <button
                type="button"
                onClick={copyBattleReport}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)]"
              >
                {copiedReport ? <Check className="h-3.5 w-3.5 text-[var(--accent)]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedReport ? '已复制战报' : '复制 Markdown 战报'}
              </button>
              <button
                type="button"
                onClick={() => setStage('setup')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-silk)] px-4 py-2 text-xs font-medium text-[var(--ink-secondary)]"
              >
                再考一场
              </button>
            </div>
          </div>

          {/* Per-question Review & Quick Subjective Self-Grading */}
          <div className="space-y-3">
            {examQuestions.map((q, idx) => {
              const ans = answers[q.id];
              const isObj = q.type === 'single' || q.type === 'multi';
              const objRes = isObj ? gradeChoice(q, ans?.choices ?? []) : null;
              const subVal = subScores[q.id];

              return (
                <div key={q.id} className="surface-card rounded-2xl p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tech text-xs font-bold text-[var(--accent)]">
                        #{idx + 1} · {q.id}
                      </span>
                      <span className="text-sm font-bold text-[var(--ink-primary)]">{q.title}</span>
                      <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                        {QUESTION_TYPE_LABEL[q.type]}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {isObj && objRes && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            objRes.verdict === 'correct' || objRes.verdict === 'acceptable'
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                              : objRes.verdict === 'controversy_info'
                              ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                              : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                          }`}
                        >
                          {objRes.verdict === 'wrong' ? (
                            <XCircle className="h-3.5 w-3.5" />
                          ) : objRes.verdict === 'controversy_info' ? (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          你的选择：{ans?.choices?.join('、') || '未选'} · {objRes.message}
                        </span>
                      )}

                      {!isObj && q.type !== 'survey' && (
                        <div className="flex items-center gap-1 text-xs">
                          <span className="text-[var(--ink-muted)]">自评：</span>
                          {[
                            { val: 1, label: '完全掌握', cls: 'border-[var(--accent)] text-[var(--accent)]' },
                            { val: 0.5, label: '部分对', cls: 'border-[var(--amber)] text-[var(--amber)]' },
                            { val: 0, label: '不会', cls: 'border-[var(--danger)] text-[var(--danger)]' },
                          ].map((b) => (
                            <button
                              key={b.val}
                              type="button"
                              onClick={() => {
                                const nextSub = { ...subScores, [q.id]: b.val };
                                setSubScores(nextSub);
                                if (activeRecordId) {
                                  persistExamRecord(remainingSec, nextSub, activeRecordId);
                                }
                              }}
                              className={`rounded-md border px-2 py-0.5 font-medium ${
                                subVal === b.val ? `${b.cls} bg-[var(--bg-elevated)] font-bold` : 'border-[var(--border-silk)] text-[var(--ink-muted)]'
                              }`}
                            >
                              {b.label}
                            </button>
                          ))}
                        </div>
                      )}

                      <Link
                        to={`/q/${q.id}`}
                        className="text-xs font-medium text-[var(--info)] hover:underline"
                      >
                        完整精讲 →
                      </Link>
                    </div>
                  </div>

                  {ans?.text?.trim() && (
                    <div className="mt-2 rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] p-2.5 text-xs">
                      <span className="font-semibold text-[var(--ink-muted)]">我的作答：</span>
                      <pre className="font-mono-tech mt-1 whitespace-pre-wrap text-[var(--ink-primary)]">
                        {ans.text}
                      </pre>
                    </div>
                  )}

                  <div className="mt-2.5 rounded-lg bg-[var(--accent-soft)]/70 p-3 text-xs">
                    <span className="font-semibold text-[var(--accent)]">参考结论：</span>
                    <MarkdownContent content={q.explanation.conclusion} className="mt-1 text-xs" />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
