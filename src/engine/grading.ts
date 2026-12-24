import type { Question } from '../types/question';

export type ChoiceVerdict =
  | 'correct'
  | 'acceptable'
  | 'wrong'
  | 'controversy_info'
  | 'survey';

export interface ChoiceGradeResult {
  verdict: ChoiceVerdict;
  shouldAddWrongBook: boolean;
  message: string;
}

export interface FillCheckResult {
  hasAutoKey: boolean;
  matched: boolean;
  normalizedInput: string;
}

function normalizeSet(keys: string[]): string[] {
  return Array.from(new Set(keys.map((k) => k.trim().toUpperCase()).filter(Boolean))).sort();
}

export function gradeChoice(q: Question, selectedKeys: string[]): ChoiceGradeResult {
  if (q.type === 'survey') {
    return {
      verdict: 'survey',
      shouldAddWrongBook: false,
      message: '个人经历与工程背景题，按实际情况作答即可，不计入对错。',
    };
  }

  const chosen = normalizeSet(selectedKeys);
  const correct = normalizeSet(q.correctKeys ?? []);
  const acceptable = normalizeSet(q.acceptableKeys ?? []);

  if (correct.length === 0) {
    return {
      verdict: 'controversy_info',
      shouldAddWrongBook: false,
      message:
        q.controversy?.note ??
        '本题在 C17 标准下无严格合法选项，请结合下方解析掌握其中的标准陷阱。',
    };
  }

  const exactMatch =
    chosen.length === correct.length && chosen.every((k, idx) => k === correct[idx]);

  if (exactMatch) {
    return {
      verdict: 'correct',
      shouldAddWrongBook: false,
      message: `回答正确（${correct.join('、')}）`,
    };
  }

  if (
    q.type === 'single' &&
    chosen.length === 1 &&
    acceptable.includes(chosen[0])
  ) {
    return {
      verdict: 'acceptable',
      shouldAddWrongBook: false,
      message: `所选 ${chosen[0]} 在特定前提下亦成立（推荐标准项：${correct.join('、')}）。请查看前提说明。`,
    };
  }

  return {
    verdict: 'wrong',
    shouldAddWrongBook: true,
    message: `参考答案：${correct.join('、')}${
      acceptable.length > 0 ? `（备选成立：${acceptable.join('、')}）` : ''
    }`,
  };
}

export function normalizeAnswerText(raw: string): string {
  return raw
    .trim()
    .replace(/[−–—]/g, '-')
    .replace(/\s+/g, '')
    .toLowerCase();
}

export function checkFillText(q: Question, input: string): FillCheckResult {
  const normalizedInput = normalizeAnswerText(input);
  const keys = q.acceptedTextAnswers ?? [];
  if (keys.length === 0) {
    return { hasAutoKey: false, matched: false, normalizedInput };
  }
  const matched =
    normalizedInput.length > 0 &&
    keys.some((k) => normalizeAnswerText(k) === normalizedInput);
  return { hasAutoKey: true, matched, normalizedInput };
}
