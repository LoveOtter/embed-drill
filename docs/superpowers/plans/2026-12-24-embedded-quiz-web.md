# EmbedDrill 嵌入式笔试真题刷题站 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy-ready package **EmbedDrill**, a zero-backend static embedded-engineering quiz web application backed by all 26 real-company exam papers (315 questions, 323 original exam images, 34 topics), with all 315 explanations technically audited and upgraded to a 4-part instructional standard.

**Architecture:** A two-stage pipeline + React SPA. Stage 1 (Python) parses `D:\dev3\Y_32_code\嵌入式笔试真题详解\逐题版` into a structured canonical dataset, optimizes all 323 exam photos to WebP, and systematically audits/upgrades all 315 explanations with GCC/Python verification and an auditable report (`data/audit-report.json` + `docs/audit-report.md`). Stage 2 (Vite 6 + React 19 + TypeScript + Tailwind CSS v4 + HashRouter + PWA) consumes the static JSON/WebP assets, implements 9 question modalities, SM-2 spaced repetition, a 3-mode mock exam engine, and an interface-decoupled IndexedDB + compact sync-code persistence layer.

**Tech Stack:** Python 3 + Pillow 13 + GCC 12.3 (audit/build scripts); Vite 6, React 19, TypeScript 5, Tailwind CSS v4, react-router-dom (HashRouter), marked, dompurify, highlight.js (C/C++), katex, idb-keyval, fflate, lucide-react, vite-plugin-pwa, Vitest, @testing-library/react.

**Spec:** `D:\dev3\Y_32_code\嵌入式笔试真题详解\quiz-web\docs\superpowers\specs\2026-12-24-embedded-quiz-web-design.md`

## Global Constraints

- Workspace root is `D:\dev3\Y_32_code\嵌入式笔试真题详解\quiz-web`; never write into `d:\dev3\AcGd32` and never mutate or overwrite files under `D:\dev3\Y_32_code\嵌入式笔试真题详解\逐题版`.
- Pure static deployment with zero backend server, database, or user-auth dependencies; routing must use `HashRouter` (`#/q/08-01`, `#/paper/08`, etc.) so Vercel, Cloudflare Pages, GitHub Pages subpaths, and local static preview all work without server rewrite rules.
- Preserve original exam integrity: never fabricate missing/cropped questions or options (16 卷 19–23、19 卷 7 & 9 右端、21 卷 1–18、22 卷 12–13 缺项、23 卷 11、24 卷 4 D 项右端); document gaps explicitly.
- Default technical convention across all 315 questions: C17, 8-bit bytes (`CHAR_BIT == 8`), common 32-bit little-endian MCU platforms unless a question specifies C++17 / 64-bit / C51.
- All 315 questions must carry structured 4-part explanations (`conclusion`, `derivation`, `pitfalls`, `followUp`), `keyPoints` (2–4 items for non-choice), proper fenced code language tags, and traceable `audit` metadata.
- Dual themes (Datasheet Light + Oscilloscope Dark), tabular monospace numerals, responsive desktop + mobile layout, and full keyboard navigation (`J/K`, `1-8`, `Enter`, `Space`, `O`, `B`, `N`, `?`).

## Review Focus

1. **Corrupted sync code or malformed JSON import** — pasting a truncated/invalid sync code or bad JSON must fail gracefully with an error message and leave existing IndexedDB/localStorage progress untouched (pinned in Task 3).
2. **Controversy / zero-answer UB (`24-11`) / dual-key (`11-03`, `22-08`, `23-04`) / survey (`01-01/03/04`) grading** — empty `correctKeys` or selecting an `acceptableKeys` option must never crash or wrongly penalize the user (pinned in Task 3 & Task 5).
3. **Keyboard shortcuts firing inside text inputs** — pressing `J`, `K`, `Space`, `1-8`, `O`, `B`, `N` while focused in `<input>`, `<textarea>`, or `[contenteditable]` must not navigate or trigger actions (pinned in Task 5).
4. **Empty pools in weak-spot mock exam & due review** — requesting a 15-question weak-spot exam with zero prior attempts must backfill cleanly with unique unseen questions without duplicates or crashes; empty review queues must render an actionable state (pinned in Task 3 & Task 7).
5. **Broken deep-link IDs (`#/q/99-99`) and angle brackets in C code (`#include <stdio.h>`)** — unknown IDs must show a friendly not-found view with return navigation; DOMPurify rendering must preserve C headers inside code blocks while stripping `<script>` XSS payloads (pinned in Task 4 & Task 6).

---

### Task 1: Project Scaffolding, Source Parser & Image Optimization Pipeline

**Files:**
- Create: `quiz-web/package.json`, `quiz-web/tsconfig.json`, `quiz-web/vite.config.ts`, `quiz-web/index.html`, `quiz-web/src/main.tsx`, `quiz-web/src/App.tsx`, `quiz-web/src/index.css`
- Create: `quiz-web/scripts/parse_source.py`
- Create: `quiz-web/scripts/optimize_images.py`
- Create: `quiz-web/scripts/validate_bank.py`
- Test: `quiz-web/scripts/test_pipeline.py`

**Interfaces:**
- Consumes: Raw corpus under `D:\dev3\Y_32_code\嵌入式笔试真题详解\逐题版\` (`目录.md`, `知识点索引.md`, `分卷/01.md..26.md`, `题图/*.jpg`)
- Produces:
  - `quiz-web/data/papers.json` (26 `PaperMeta` entries)
  - `quiz-web/data/topics.json` (34 `TopicMeta` entries mapped to 5 domains)
  - `quiz-web/data/raw_parsed.json` (315 structured baseline questions ready for audit/upgrade)
  - `quiz-web/public/exam-images/*` (323 WebP/JPG images) + `quiz-web/data/image-map.json`
  - `validate_bank.py` CLI (`--mode baseline|strict`) exiting `0` on valid bank, non-zero with itemized errors otherwise.

- [ ] **Step 1: Initialize git repo and scaffold Vite + React 19 + TS + Tailwind v4 + Vitest workspace**

Create `quiz-web/` with `git init`, `package.json` (dependencies: `react`, `react-dom`, `react-router-dom`, `marked`, `dompurify`, `highlight.js`, `katex`, `idb-keyval`, `fflate`, `lucide-react`; devDependencies: `vite`, `@vitejs/plugin-react`, `vite-plugin-pwa`, `typescript`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@types/react`, `@types/react-dom`, `@types/dompurify`, `@types/katex`), `tsconfig.json`, `vite.config.ts`, minimal `index.html`, and run `npm install`.

- [ ] **Step 2: Write failing pipeline test `quiz-web/scripts/test_pipeline.py`**

```python
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]

def test_parsed_counts_and_special_cases():
    papers = json.loads((ROOT / "data/papers.json").read_text(encoding="utf-8"))
    topics = json.loads((ROOT / "data/topics.json").read_text(encoding="utf-8"))
    raw = json.loads((ROOT / "data/raw_parsed.json").read_text(encoding="utf-8"))
    img_map = json.loads((ROOT / "data/image-map.json").read_text(encoding="utf-8"))

    assert len(papers) == 26
    assert len(topics) == 34
    assert len(raw) == 315
    assert len(img_map) == 323

    by_id = {q["id"]: q for q in raw}
    assert by_id["01-01"]["type"] == "survey"
    assert by_id["08-10"]["type"] == "coding"
    assert by_id["13-24"]["type"] == "multi" and by_id["13-24"]["correctKeys"] == ["B", "C"]
    assert by_id["24-11"]["correctKeys"] == [] and by_id["24-11"]["controversy"]["kind"] == "no_valid_option"
    assert by_id["22-12"]["type"] == "fill" and by_id["22-12"]["controversy"]["kind"] == "cropped"
    assert len(by_id["01-05"]["originalImages"]) == 2
    assert len(by_id["18-08"]["stemImages"]) == 1
```

- [ ] **Step 3: Run test to verify failure**

Run: `python -m unittest quiz-web/scripts/test_pipeline.py` (or `pytest` / direct python runner)
Expected: FAIL (`FileNotFoundError` for `papers.json`).

- [ ] **Step 4: Implement `optimize_images.py`, `parse_source.py`, and `validate_bank.py`**

- `optimize_images.py`: Converts each of the 323 `.jpg` files in `../逐题版/题图` to WebP (`quality=82`, `method=4`) in `public/exam-images/`; keeps original `.jpg` if WebP is larger; writes `data/image-map.json` (`{"01-01.jpg": "exam-images/01-01.webp", ...}`).
- `parse_source.py`: Parses `目录.md`, `知识点索引.md`, and `分卷/01.md..26.md`, maps the 34 topics to the 5 domains (`c_cpp`, `embedded`, `hardware`, `rtos_algo`, `engineering`), handles all special question classifications (`01-01/03/04` survey, `08-10` coding, `13-24/25` multi, `22-12` cropped fill, `24-11` UB no valid option, `08-01`/`11-03`/`13-26`/`22-08`/`23-04` controversy/dual-key, direct `stemImages` vs collapsible `originalImages`), computes `relatedIds` across papers sharing exact sub-topic concepts, and outputs `data/papers.json`, `data/topics.json`, `data/raw_parsed.json`.
- `validate_bank.py`: Validates counts, unique IDs, image existence on disk, option keys, controversy tags, and in `--strict` mode verifies all 315 questions have non-empty 4-part explanations (`conclusion`, `derivation`, `pitfalls`, `followUp`), `keyPoints` (2–4 items for non-choice/non-survey), tagged code blocks (no untagged ` ``` `), and `audit` status.

- [ ] **Step 5: Run scripts & tests, verify PASS, and commit**

Run:
```powershell
python scripts/optimize_images.py
python scripts/parse_source.py
python scripts/validate_bank.py --mode baseline
python scripts/test_pipeline.py
```
Expected: All 323 images optimized (<4.5 MB total), 26 papers / 315 questions / 34 topics validated, test passes.
Commit: `feat: scaffold quiz-web and build source parser plus image optimizer`

---

### Task 2: Full 315-Question Technical Audit & Four-Part Explanation Upgrade

**Files:**
- Create: `quiz-web/data/batches/batch_01.json` .. `quiz-web/data/batches/batch_06.json` (intermediate per-batch audited outputs)
- Create: `quiz-web/scripts/merge_audit.py`
- Create: `quiz-web/scripts/export_upgraded_md.py`
- Create: `quiz-web/data/questions.json` (canonical audited 315 questions)
- Create: `quiz-web/data/audit-report.json`
- Create: `quiz-web/docs/audit-report.md`

**Interfaces:**
- Consumes: `quiz-web/data/raw_parsed.json`, `D:\dev3\Y_32_code\嵌入式笔试真题详解\逐题版\题图\*` (for visual cross-check of diagram/disputed questions), `gcc` (C17 verification), `python` (numerical/circuit verification)
- Produces:
  - `quiz-web/data/questions.json` (passing `validate_bank.py --mode strict`)
  - `quiz-web/data/audit-report.json` (structured report rendered by `/audit`)
  - `quiz-web/docs/audit-report.md` (human-readable audit report)

- [ ] **Step 1: Run automated pre-audit verification script**

Run a quick C17/Python verification check over all code-output, bitwise, pointer-arithmetic, alignment, endianness, radix, and circuit-calculation questions in `raw_parsed.json`, logging any discrepancies or suspicious answers and flagging all 124 short (<90-char) explanations + 44 untagged code blocks.

- [ ] **Step 2: Batch-audit & upgrade all 26 papers (315 questions) into 6 clean batches**

Partition all 26 papers into 6 balanced batches (~50–55 questions each):
- Batch 1: Papers `01–06` (50 questions: firmware engineering, key/LED state machine, BLDC/MOSFET, WDT, C macros/pointers/bare-metal)
- Batch 2: Papers `07–09` (51 questions: C/OS, C++17/C analysis, analog/digital electronics & MCU)
- Batch 3: Papers `10–12` (37 questions: control/motor/ADC/PID, C basics, UART/system debug)
- Batch 4: Papers `13–15` (45 questions: OPTEK 34-question skill test, C language, ADC filter)
- Batch 5: Papers `16–21` (61 questions: DS/Josephus, pointer reading, analog circuits, C short answer, memory layout, KOTEI)
- Batch 6: Papers `22–26` (71 questions: online screenshots, embedded SW engineer, C choice+coding, logic+C, C output)

For EVERY question in every batch:
1. Verify factual & C17/hardware accuracy (cross-check diagram images and run `gcc -std=c17` / Python math on tricky code & circuits).
2. Fix any original inaccuracy, ambiguity, or missing assumption; record `audit.status` (`verified` / `fixed` / `expanded`) and `audit.summary`.
3. Upgrade to full 4-part `explanation` (`conclusion`, `derivation`, `pitfalls`, `followUp`), `referenceCode` (for coding/code tasks), `keyPoints` (2–4 actionable self-grading points for non-choice), full per-option `analysis` (for choice), `difficulty` (1–3), `subTags`, `acceptedTextAnswers` (for deterministic fill/code-output), and clean fenced code language tags (`c` / `cpp` / `text`).

- [ ] **Step 3: Merge batches, generate `audit-report.json` & `docs/audit-report.md`, and run strict validation**

Implement `scripts/merge_audit.py` and `scripts/export_upgraded_md.py`. Run:
```powershell
python scripts/merge_audit.py
python scripts/validate_bank.py --mode strict
python scripts/export_upgraded_md.py
```
Expected: `315/315 questions PASSED strict validation`, `0 missing images`, `0 untagged code blocks`, `audit-report.json` and `docs/audit-report.md` generated.

- [ ] **Step 4: Commit audited dataset & report**

Commit: `feat(data): audit and upgrade all 315 embedded exam questions`

---

### Task 3: Core Types, Grading Engine, SRS Scheduler, Exam Generator & Storage Layer

**Files:**
- Create: `quiz-web/src/types/question.ts`
- Create: `quiz-web/src/engine/grading.ts`
- Create: `quiz-web/src/engine/srs.ts`
- Create: `quiz-web/src/engine/examGenerator.ts`
- Create: `quiz-web/src/storage/ProgressStore.ts`
- Create: `quiz-web/src/storage/indexedDbStore.ts`
- Create: `quiz-web/src/storage/syncCodec.ts`
- Test: `quiz-web/src/__tests__/grading.test.ts`
- Test: `quiz-web/src/__tests__/srs.test.ts`
- Test: `quiz-web/src/__tests__/examGenerator.test.ts`
- Test: `quiz-web/src/__tests__/syncCodec.test.ts`

**Interfaces:**
- Produces:
  - `src/types/question.ts`: `Question`, `PaperMeta`, `TopicMeta`, `AuditReport`, `MasteryLevel` (`'unknown' | 'fuzzy' | 'mastered'`), `QuestionProgress`, `ExamRecord`, `UserProgressSnapshot`, `UserPreferences`
  - `gradeChoice(q: Question, selectedKeys: string[]): ChoiceGradeResult` (verdict: `'correct' | 'acceptable' | 'wrong' | 'controversy_info' | 'survey'`)
  - `checkFillText(q: Question, input: string): FillCheckResult` (normalized case/whitespace/hex/minus comparison)
  - `scheduleNextReview(prev: QuestionProgress | undefined, rating: MasteryLevel, nowMs?: number): QuestionProgress`
  - `isDueForReview(p: QuestionProgress, nowMs?: number): boolean`
  - `generateExam(mode: ExamMode, questions: Question[], progress: Record<string, QuestionProgress>, opts?: ExamOptions): GeneratedExam`
  - `ProgressStore` interface + `createIndexedDbStore(): ProgressStore`
  - `encodeSyncCode(snapshot: UserProgressSnapshot): string` & `decodeSyncCode(code: string): DecodeResult`

- [ ] **Step 1: Write failing unit tests covering core behavior + Review Focus #1, #2, #4**

Create `grading.test.ts`, `srs.test.ts`, `examGenerator.test.ts`, `syncCodec.test.ts`:
- `grading.test.ts`: single correct/wrong, multi exact/partial/wrong, `11-03` dual-key returns `'acceptable'`, `24-11` (`correctKeys: []`) returns `'controversy_info'` without throwing, `01-01` survey returns `'survey'`, `checkFillText` normalizes `' 0X18 '` == `'0x18'` and `'−3'` == `'-3'`.
- `srs.test.ts`: `unknown` → +1d & in wrong book; `fuzzy` → +3d; `mastered` ladders 7d → 14d → 30d and clears active wrong flag after 2 consecutive mastered/correct ratings.
- `examGenerator.test.ts`: full-paper mode preserves exact paper order; comprehensive mock picks 20 unique questions across domain weights; weak-spot mode with 0 prior attempts (Review Focus #4) backfills 15 unique questions without duplicates or crash.
- `syncCodec.test.ts`: round-trip preserves mastery/bookmarks/wrong states cleanly; truncated/corrupted string or malformed JSON (Review Focus #1) returns `{ ok: false, error: ... }` without throwing.

- [ ] **Step 2: Run Vitest to verify tests fail**

Run: `npx vitest run`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `types/question.ts`, `grading.ts`, `srs.ts`, `examGenerator.ts`, `ProgressStore.ts`, `indexedDbStore.ts`, `syncCodec.ts`**

Implement clean, pure functions for engines and `idb-keyval` + `localStorage` fallback for `indexedDbStore.ts`, using `fflate` deflateSync/inflateSync + base64url with version prefix `ED1:` for `syncCodec.ts`.

- [ ] **Step 4: Run Vitest & TypeScript check to verify PASS, then commit**

Run: `npx vitest run; npx tsc --noEmit`
Expected: All tests PASS, 0 TS errors.
Commit: `feat(core): add grading, SRS, exam generator, and decoupled progress store`

---

### Task 4: Visual Design System, App Shell, Markdown/KaTeX Renderer & Exam Image Lightbox

**Files:**
- Modify: `quiz-web/index.html`, `quiz-web/src/index.css`, `quiz-web/vite.config.ts`
- Create: `quiz-web/src/hooks/useTheme.ts`
- Create: `quiz-web/src/hooks/useBank.ts`
- Create: `quiz-web/src/hooks/useProgress.tsx`
- Create: `quiz-web/src/components/Layout.tsx`
- Create: `quiz-web/src/components/MarkdownContent.tsx`
- Create: `quiz-web/src/components/ExamImageLightbox.tsx`
- Create: `quiz-web/src/components/ShortcutModal.tsx`
- Test: `quiz-web/src/__tests__/MarkdownContent.test.tsx`

**Interfaces:**
- Consumes: `data/questions.json`, `data/papers.json`, `data/topics.json`, `data/audit-report.json`, `ProgressStore`
- Produces:
  - `useTheme(): { theme: 'light' | 'dark'; toggleTheme: () => void }`
  - `useBank(): { questions, papers, topics, auditReport, byId, byPaper, byTopic }`
  - `ProgressProvider` & `useProgress()` context hook
  - `<Layout>` top nav with due-review badge, theme switch, mobile drawer, `?` shortcut modal
  - `<MarkdownContent content={string} className?: string />`
  - `<ExamImageLightbox images={string[]} open={boolean} onClose={() => void} title?: string />`

- [ ] **Step 1: Write failing test `MarkdownContent.test.tsx` pinning Review Focus #5**

Test assertions:
- Renders C code block containing `#include <stdio.h>` with `<stdio.h>` preserved in visible text and syntax highlighting classes applied.
- Strips `<script>alert(1)</script>` and `onerror=` XSS attributes via DOMPurify.
- Renders inline KaTeX `$V_1 = 6.53\text{ V}$` without raw `$` leakage.

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run src/__tests__/MarkdownContent.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement Datasheet Light & Oscilloscope Dark theme system, hooks, Layout, MarkdownContent, and ExamImageLightbox**

- `index.css`: Define CSS custom properties (`--bg-canvas`, `--bg-surface`, `--bg-elevated`, `--ink-primary`, `--ink-muted`, `--accent`, `--accent-soft`, `--amber`, `--danger`, `--border-silk`) for `:root` (Datasheet Light `#F6F5F0` / `#0C7A63`) and `[data-theme="dark"]` (Oscilloscope Dark `#0B0F14` / `#2EE6A6`), faint engineering grid texture, tabular monospace rules, custom highlight.js token theme matching both palettes.
- `MarkdownContent.tsx`: Configure `marked` with custom code renderer (`highlight.js` C/C++/plaintext) and KaTeX math pass, sanitize with `DOMPurify` (allowing KaTeX tags/MathML/classes while blocking scripts/event handlers).
- `ExamImageLightbox.tsx`: Full zoom (0.5x–4x via wheel or buttons), pointer drag pan, 90° rotate button, multi-image tabs (`原图 1/2`), Escape to close, accessible focus/close button.
- `vite.config.ts`: Configure `vite-plugin-pwa` manifest (`EmbedDrill 嵌入式真题实验室`) and Cache-First runtime caching for `exam-images/*`.

- [ ] **Step 4: Run tests & typecheck, verify PASS, and commit**

Run: `npx vitest run; npx tsc --noEmit`
Expected: PASS.
Commit: `feat(ui): add dual-theme engineering design system, renderer, and exam lightbox`

---

### Task 5: 9-Modality Question Workspace, Code Scratchpad & Four-Part Explanation Panel

**Files:**
- Create: `quiz-web/src/components/CodeScratchpad.tsx`
- Create: `quiz-web/src/components/ExplanationPanel.tsx`
- Create: `quiz-web/src/components/QuestionWorkspace.tsx`
- Test: `quiz-web/src/__tests__/QuestionWorkspace.test.tsx`

**Interfaces:**
- Consumes: `Question`, `gradeChoice`, `checkFillText`, `useProgress`, `MarkdownContent`, `ExamImageLightbox`
- Produces:
  - `<CodeScratchpad questionId={string} initialCode={string} referenceCode?: string showDiff={boolean} onChange={(code: string) => void} />`
  - `<ExplanationPanel question={Question} progress?: QuestionProgress onRate={(m: MasteryLevel) => void} onJumpQuestion={(id: string) => void} />`
  - `<QuestionWorkspace question={Question} onPrev?: () => void onNext?: () => void examMode?: boolean ... />`

- [ ] **Step 1: Write failing component tests `QuestionWorkspace.test.tsx` pinning Review Focus #2 & #3**

Test assertions:
- Single choice (`01-05`): clicking `B` marks correct and reveals 4-part explanation + option breakdown.
- Controversy UB question (`24-11`): clicking any option displays the controversy notice banner instead of marking user wrong.
- Coding question (`01-17`): typing in scratchpad does NOT trigger `J`/`K`/`Space`/`O` global shortcuts (Review Focus #3); clicking "揭晓解析" shows side-by-side reference code + `keyPoints` checklist + mastery buttons.

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run src/__tests__/QuestionWorkspace.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `CodeScratchpad.tsx`, `ExplanationPanel.tsx`, and `QuestionWorkspace.tsx`**

- `CodeScratchpad.tsx`: Monospace textarea with synchronized line-number gutter, Tab inserts 4 spaces, debounced persistence via `useProgress().saveDraft`, and toggleable side-by-side / stacked comparison with `referenceCode` (syntax-highlighted).
- `ExplanationPanel.tsx`: Structured 4-part cards (`核心结论`, `分步推导 / 代码推演`, `常见踩坑与标准边界`, `面试延伸`), per-option verdict badges for choice questions, interactive `keyPoints` checklist for non-choice questions, 3 mastery buttons (`不会 · 1天后`, `模糊 · 3天后`, `已掌握 · 7天+`), auto-saved personal notes textarea, related-questions chips, copy direct link (`#/q/:id`), copy Markdown card, and errata feedback template button.
- `QuestionWorkspace.tsx`: Renders PCB silkscreen header (`P08 · Q01`, type badge, difficulty stars, topic pill, controversy warning pill), direct `stemImages` with click-to-zoom, optional desktop split-pane original exam photo viewer (`O`), all 9 interactive question surfaces, and safe keyboard listener that strictly ignores `INPUT`, `TEXTAREA`, `SELECT`, and `isContentEditable` targets.

- [ ] **Step 4: Run tests & typecheck, verify PASS, and commit**

Run: `npx vitest run; npx tsc --noEmit`
Expected: PASS.
Commit: `feat(practice): build 9-modality question workspace, code scratchpad, and 4-part explanation panel`

---

### Task 6: Dashboard Home, Practice Runner, Full Bank Search & Topic Heatmap

**Files:**
- Create: `quiz-web/src/components/TopicHeatmap.tsx`
- Create: `quiz-web/src/pages/HomePage.tsx`
- Create: `quiz-web/src/pages/PracticePage.tsx`
- Create: `quiz-web/src/pages/BankPage.tsx`
- Test: `quiz-web/src/__tests__/PracticePage.test.tsx`

**Interfaces:**
- Consumes: `useBank`, `useProgress`, `QuestionWorkspace`, `TopicHeatmap`
- Produces:
  - Routes wired in `App.tsx`: `#/`, `#/paper/:paperId`, `#/topic/:topicId`, `#/q/:questionId`, `#/review/:mode`, `#/bank`

- [ ] **Step 1: Write failing test `PracticePage.test.tsx` pinning Review Focus #5 (invalid deep-link)**

Test assertions:
- Navigating to `#/q/99-99` renders a friendly "未找到该题目" fallback with a link back to `#/` and `#/bank` (no crash/blank screen).
- Navigating to `#/q/08-01` renders question `08-01` with its title and options.

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run src/__tests__/PracticePage.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `TopicHeatmap.tsx`, `HomePage.tsx`, `PracticePage.tsx`, `BankPage.tsx`**

- `TopicHeatmap.tsx`: 5 domain summary cards (SVG progress rings + mastered/total counts) + 34 interactive topic cells color-coded by mastery percentage.
- `HomePage.tsx`: Hero KPI bar (overall progress ring, accuracy, today's due SRS count, CTAs: 继续刷题 / 限时模拟考 / 今日错题复习), `TopicHeatmap`, and 26 company exam paper cards with filter bar (keyword, unfinished, has choice/coding) + question-type distribution micro-bar + gap notice badge.
- `PracticePage.tsx`: Unified session runner for paper / topic / single-question / review-queue contexts, top progress strip + collapsible numbered question navigator drawer showing per-question status dots (unseen / wrong / fuzzy / mastered / bookmarked), plus graceful not-found fallback.
- `BankPage.tsx`: Real-time debounced search across ID/title/stem/topic/tags/explanation + multi-facet filters (domain, topic, type, difficulty, status, controversy-only, diagram-only) with clickable list jumping straight into practice context.

- [ ] **Step 4: Run tests & typecheck, verify PASS, and commit**

Run: `npx vitest run; npx tsc --noEmit`
Expected: PASS.
Commit: `feat(pages): add dashboard home, topic heatmap, unified practice runner, and bank search`

---

### Task 7: Mock Exam Arena, Spaced-Repetition Review Center, Audit Log & Sync Settings

**Files:**
- Create: `quiz-web/src/pages/ExamPage.tsx`
- Create: `quiz-web/src/pages/ReviewPage.tsx`
- Create: `quiz-web/src/pages/AuditPage.tsx`
- Create: `quiz-web/src/pages/SettingsPage.tsx`
- Modify: `quiz-web/src/App.tsx` (wire all routes cleanly)
- Test: `quiz-web/src/__tests__/ReviewAndSettings.test.tsx`

**Interfaces:**
- Consumes: `generateExam`, `isDueForReview`, `encodeSyncCode`, `decodeSyncCode`, `useBank`, `useProgress`, `QuestionWorkspace`
- Produces:
  - Routes: `#/exam`, `#/review`, `#/audit`, `#/settings`

- [ ] **Step 1: Write failing test `ReviewAndSettings.test.tsx` pinning Review Focus #1 & #4 (UI layer)**

Test assertions:
- `ReviewPage` with empty progress shows an actionable empty state ("暂无待复习错题") with CTA to start practicing.
- `SettingsPage` pasting an invalid sync code `"ED1:corrupted!!!"` displays an inline error alert without clearing existing progress.

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run src/__tests__/ReviewAndSettings.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `ExamPage.tsx`, `ReviewPage.tsx`, `AuditPage.tsx`, `SettingsPage.tsx`, and wire `App.tsx`**

- `ExamPage.tsx`: 3-stage state machine (`setup` → `active` → `report`). Setup chooses Paper / Comprehensive 20 / Weak-Spot 15 + timer duration. Active hides explanations, runs ticking monospace countdown, flag-for-review toggle, question grid, submit confirmation. Report auto-grades objective questions, offers quick subjective checklist scoring, renders 5-domain SVG radar/bar diagnostic, one-click import wrong items into SRS queue, and copies Markdown exam report; persists exam history in `ProgressStore`.
- `ReviewPage.tsx`: Tabs for `今日待复习`, `全部错题`, `我的收藏`, `我的笔记`; filter by topic/type; launch continuous review practice (`#/review/due`, `#/review/wrong`, `#/review/bookmarks`); clean empty states.
- `AuditPage.tsx`: Displays 315-question audit summary KPIs (verified / fixed / expanded), full original-exam gap table (papers 16, 19, 21, 22, 23, 24), C17/hardware conventions, and searchable filterable audit change log from `data/audit-report.json`.
- `SettingsPage.tsx`: Compact sync code copy & paste-to-restore (with merge vs overwrite toggle), JSON file export/import, choice instant-grade preference toggle, GitHub repo errata URL config, and two-step clear-all-data reset.

- [ ] **Step 4: Run tests & typecheck, verify PASS, and commit**

Run: `npx vitest run; npx tsc --noEmit`
Expected: PASS.
Commit: `feat(pages): add mock exam arena, SRS review center, audit log, and sync settings`

---

### Task 8: Deployment Packaging, Production Build & Live Browser Verification

**Files:**
- Create: `quiz-web/vercel.json`
- Create: `quiz-web/.github/workflows/deploy-pages.yml`
- Create: `quiz-web/README.md`

**Interfaces:**
- Consumes: Full built application in `quiz-web/dist/`
- Produces: Verified production bundle ready for instant push to Vercel / Cloudflare Pages / GitHub Pages

- [ ] **Step 1: Add deployment configs and `README.md`**

Create `vercel.json`, GitHub Pages Actions workflow (`deploy-pages.yml`), and concise `README.md` covering local dev, data audit pipeline commands, and 3-minute deploy instructions for Vercel / Cloudflare Pages / GitHub Pages.

- [ ] **Step 2: Run full verification gate**

Run:
```powershell
python scripts/validate_bank.py --mode strict
npx vitest run
npx tsc --noEmit
npm run build
```
Expected: All pass with 0 errors, clean `dist/` bundle generated.

- [ ] **Step 3: Live browser verification (desktop & mobile viewports)**

Start `npx vite preview --port 4173` in background and verify via `chrome-devtools` MCP against user's external Chrome (checking console errors = 0, network 404 = 0, HomePage, Paper Practice, Choice grading + UB `24-11`, Coding Scratchpad, Circuit image lightbox zoom `18-08`, Mock Exam flow, Audit page, Light/Dark theme toggle, and 390px mobile layout). Stop preview server cleanly afterward.

- [ ] **Step 4: Final commit**

Commit: `chore(deploy): add static hosting configs, README, and verified production build`
