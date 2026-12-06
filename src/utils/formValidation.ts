// フォーム入力の検証（純粋関数）。エラーメッセージは画面にそのまま出す

import { CERTIFICATION_STATUSES } from '../types/skill';
import type {
  CertificationStatus,
  Milestone,
  SkillLevel,
  UserCertification,
  UserSkill,
} from '../types/skill';
import { MAX_YEARS, isYearMonth } from './storage';

/** メモ・備考の最大文字数 */
export const MAX_MEMO_LENGTH = 1000;
/** 表示名・マイルストーン名の最大文字数 */
export const MAX_TITLE_LENGTH = 100;

export type FormResult<T, K extends string> =
  | { ok: true; value: T }
  | { ok: false; errors: Partial<Record<K, string>> };

/** 年数の入力文字列を数値にする（0〜60、小数第1位まで） */
export function parseYears(text: string): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = text.trim();
  if (trimmed === '') return { ok: false, error: '年数を入力してください' };
  const normalized = trimmed.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  if (!/^\d+(\.\d+)?$/.test(normalized)) return { ok: false, error: '0 以上の数字で入力してください' };
  const value = Math.round(Number(normalized) * 10) / 10;
  if (value > MAX_YEARS) return { ok: false, error: `${MAX_YEARS} 年以下で入力してください` };
  return { ok: true, value };
}

function isSkillLevel(value: number): value is SkillLevel {
  return Number.isInteger(value) && value >= 1 && value <= 5;
}

// ---------------------------------------------------------------------------
// プロフィール
// ---------------------------------------------------------------------------

export function validateDisplayName(name: string): string | null {
  return name.length > MAX_TITLE_LENGTH ? `${MAX_TITLE_LENGTH} 文字以内で入力してください` : null;
}

// ---------------------------------------------------------------------------
// スキル
// ---------------------------------------------------------------------------

export interface SkillFormInput {
  skillId: string;
  level: number;
  yearsText: string;
  memo: string;
}

export type SkillFormField = 'skillId' | 'level' | 'years' | 'memo';

/**
 * スキル入力を検証する。
 * @param registeredIds 登録済みのスキルID（追加時の重複チェック用）
 * @param editingId 編集中のスキルID（編集時は自分自身を重複とみなさない）
 */
export function validateSkillForm(
  input: SkillFormInput,
  knownSkillIds: ReadonlySet<string>,
  registeredIds: ReadonlySet<string>,
  editingId: string | null = null,
): FormResult<UserSkill, SkillFormField> {
  const errors: Partial<Record<SkillFormField, string>> = {};

  if (input.skillId === '') errors.skillId = 'スキルを選んでください';
  else if (editingId === null && !knownSkillIds.has(input.skillId)) errors.skillId = '一覧にないスキルです';
  else if (input.skillId !== editingId && registeredIds.has(input.skillId)) errors.skillId = 'このスキルは登録済みです';

  if (!isSkillLevel(input.level)) errors.level = '熟練度を選んでください';

  const years = parseYears(input.yearsText);
  if (!years.ok) errors.years = years.error;

  if (input.memo.length > MAX_MEMO_LENGTH) errors.memo = `${MAX_MEMO_LENGTH} 文字以内で入力してください`;

  if (Object.keys(errors).length > 0 || !years.ok || !isSkillLevel(input.level)) return { ok: false, errors };
  return { ok: true, value: { skillId: input.skillId, level: input.level, years: years.value, memo: input.memo.trim() } };
}

// ---------------------------------------------------------------------------
// 資格
// ---------------------------------------------------------------------------

export interface CertificationFormInput {
  certId: string;
  status: string;
  acquiredAt: string;
  plannedAt: string;
}

export type CertificationFormField = 'certId' | 'status' | 'acquiredAt' | 'plannedAt';

/** 資格入力を検証する。年月は任意入力（入れた場合だけ YYYY-MM を確認）。ステータスに関係ない年月は捨てる */
export function validateCertificationForm(
  input: CertificationFormInput,
  knownCertIds: ReadonlySet<string>,
  registeredIds: ReadonlySet<string>,
  editingId: string | null = null,
): FormResult<UserCertification, CertificationFormField> {
  const errors: Partial<Record<CertificationFormField, string>> = {};

  if (input.certId === '') errors.certId = '資格を選んでください';
  else if (editingId === null && !knownCertIds.has(input.certId)) errors.certId = '一覧にない資格です';
  else if (input.certId !== editingId && registeredIds.has(input.certId)) errors.certId = 'この資格は登録済みです';

  const status = (CERTIFICATION_STATUSES as readonly string[]).includes(input.status)
    ? (input.status as CertificationStatus)
    : null;
  if (!status) errors.status = 'ステータスを選んでください';

  const acquiredAt = input.acquiredAt.trim();
  const plannedAt = input.plannedAt.trim();
  if (status === 'acquired' && acquiredAt !== '' && !isYearMonth(acquiredAt)) {
    errors.acquiredAt = '年月は YYYY-MM の形式で入力してください';
  }
  if (status === 'planned' && plannedAt !== '' && !isYearMonth(plannedAt)) {
    errors.plannedAt = '年月は YYYY-MM の形式で入力してください';
  }

  if (Object.keys(errors).length > 0 || !status) return { ok: false, errors };

  const value: UserCertification = { certId: input.certId, status };
  if (status === 'acquired' && acquiredAt !== '') value.acquiredAt = acquiredAt;
  if (status === 'planned' && plannedAt !== '') value.plannedAt = plannedAt;
  return { ok: true, value };
}

// ---------------------------------------------------------------------------
// マイルストーン
// ---------------------------------------------------------------------------

export interface MilestoneFormInput {
  date: string;
  title: string;
  note: string;
}

export type MilestoneFormField = 'date' | 'title' | 'note';

export function validateMilestoneForm(input: MilestoneFormInput, id: string): FormResult<Milestone, MilestoneFormField> {
  const errors: Partial<Record<MilestoneFormField, string>> = {};
  const date = input.date.trim();
  const title = input.title.trim();

  if (date === '') errors.date = '年月を入力してください';
  else if (!isYearMonth(date)) errors.date = '年月は YYYY-MM の形式で入力してください';

  if (title === '') errors.title = 'タイトルを入力してください';
  else if (title.length > MAX_TITLE_LENGTH) errors.title = `${MAX_TITLE_LENGTH} 文字以内で入力してください`;

  if (input.note.length > MAX_MEMO_LENGTH) errors.note = `${MAX_MEMO_LENGTH} 文字以内で入力してください`;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { id, date, title, note: input.note.trim() } };
}
