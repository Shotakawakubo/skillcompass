// ユーザーデータの検証・localStorage への保存と復元・JSON 入出力

import { AREAS, CERTIFICATION_STATUSES, ENGLISH_LEVELS, ROLE_LEVELS, SCHEMA_VERSION } from '../types/skill';
import type {
  Area,
  CertificationStatus,
  EnglishLevel,
  Milestone,
  RoleLevel,
  SkillLevel,
  TreeOverride,
  UserCertification,
  UserData,
  UserProfile,
  UserSkill,
} from '../types/skill';

export const STORAGE_KEY = 'skillcompass:userData:v1';
/** 自動保存のデバウンス時間（ミリ秒） */
export const SAVE_DEBOUNCE_MS = 300;
/** 経験年数・実務年数として受け付ける上限 */
export const MAX_YEARS = 60;

/** localStorage と同じ形のインターフェース（テストで差し替えるため） */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

// ---------------------------------------------------------------------------
// 初期値
// ---------------------------------------------------------------------------

export function createDefaultProfile(): UserProfile {
  return {
    displayName: '',
    yearsOfExperience: 0,
    roleLevel: 'junior',
    area: 'tokyo',
    english: 'none',
    targetRoleId: null,
  };
}

export function createEmptyUserData(now: string = new Date().toISOString()): UserData {
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: createDefaultProfile(),
    skills: [],
    certifications: [],
    milestones: [],
    treeOverrides: {},
    updatedAt: now,
  };
}

/** スキル・資格・マイルストーン・手動ステータスが1件もないか */
export function isUserDataEmpty(user: UserData): boolean {
  return (
    user.skills.length === 0 &&
    user.certifications.length === 0 &&
    user.milestones.length === 0 &&
    Object.keys(user.treeOverrides).length === 0
  );
}

// ---------------------------------------------------------------------------
// 検証
// ---------------------------------------------------------------------------

export type ValidationResult = { ok: true; data: UserData; warnings: string[] } | { ok: false; error: string };

const YEAR_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/** YYYY-MM 形式か */
export function isYearMonth(value: unknown): value is string {
  return typeof value === 'string' && YEAR_MONTH_PATTERN.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

function isYears(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_YEARS;
}

function isSkillLevel(value: unknown): value is SkillLevel {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function validateProfile(input: unknown, warnings: string[]): UserProfile {
  const profile = createDefaultProfile();
  if (!isRecord(input)) {
    if (input !== undefined) warnings.push('プロフィールの形式が不正なため初期値にしました');
    return profile;
  }
  const field = (name: string): void => {
    warnings.push(`プロフィールの「${name}」が不正なため初期値にしました`);
  };

  if (typeof input.displayName === 'string') profile.displayName = input.displayName;
  else if (input.displayName !== undefined) field('表示名');

  if (isYears(input.yearsOfExperience)) profile.yearsOfExperience = input.yearsOfExperience;
  else if (input.yearsOfExperience !== undefined) field('経験年数');

  if (isOneOf<RoleLevel>(ROLE_LEVELS, input.roleLevel)) profile.roleLevel = input.roleLevel;
  else if (input.roleLevel !== undefined) field('役割レベル');

  if (isOneOf<Area>(AREAS, input.area)) profile.area = input.area;
  else if (input.area !== undefined) field('勤務エリア');

  if (isOneOf<EnglishLevel>(ENGLISH_LEVELS, input.english)) profile.english = input.english;
  else if (input.english !== undefined) field('英語力');

  if (input.targetRoleId === null || isNonEmptyString(input.targetRoleId)) profile.targetRoleId = input.targetRoleId;
  else if (input.targetRoleId !== undefined) field('目標職種');

  return profile;
}

/** 配列の各要素を検証し、不正・重複した要素を捨てる */
function validateList<T>(
  input: unknown,
  label: string,
  parse: (item: unknown) => T | null,
  keyOf: (item: T) => string,
  warnings: string[],
): T[] {
  if (input === undefined) return [];
  if (!Array.isArray(input)) {
    warnings.push(`${label}の形式が不正なため空にしました`);
    return [];
  }
  const result: T[] = [];
  const seen = new Set<string>();
  let invalid = 0;
  let duplicated = 0;
  for (const raw of input) {
    const item = parse(raw);
    if (!item) {
      invalid += 1;
      continue;
    }
    const key = keyOf(item);
    if (seen.has(key)) {
      duplicated += 1;
      continue;
    }
    seen.add(key);
    result.push(item);
  }
  if (invalid > 0) warnings.push(`${label}のうち不正な ${invalid} 件を除外しました`);
  if (duplicated > 0) warnings.push(`${label}のうち重複した ${duplicated} 件を除外しました`);
  return result;
}

function parseSkill(raw: unknown): UserSkill | null {
  if (!isRecord(raw)) return null;
  if (!isNonEmptyString(raw.skillId) || !isSkillLevel(raw.level) || !isYears(raw.years)) return null;
  if (raw.memo !== undefined && typeof raw.memo !== 'string') return null;
  return { skillId: raw.skillId, level: raw.level, years: raw.years, memo: raw.memo ?? '' };
}

function parseCertification(raw: unknown): UserCertification | null {
  if (!isRecord(raw)) return null;
  if (!isNonEmptyString(raw.certId) || !isOneOf<CertificationStatus>(CERTIFICATION_STATUSES, raw.status)) return null;
  if (raw.acquiredAt !== undefined && !isYearMonth(raw.acquiredAt)) return null;
  if (raw.plannedAt !== undefined && !isYearMonth(raw.plannedAt)) return null;
  const cert: UserCertification = { certId: raw.certId, status: raw.status };
  if (raw.acquiredAt !== undefined) cert.acquiredAt = raw.acquiredAt;
  if (raw.plannedAt !== undefined) cert.plannedAt = raw.plannedAt;
  return cert;
}

function parseMilestone(raw: unknown): Milestone | null {
  if (!isRecord(raw)) return null;
  if (!isNonEmptyString(raw.id) || !isYearMonth(raw.date) || !isNonEmptyString(raw.title)) return null;
  if (raw.note !== undefined && typeof raw.note !== 'string') return null;
  return { id: raw.id, date: raw.date, title: raw.title, note: raw.note ?? '' };
}

function validateTreeOverrides(input: unknown, warnings: string[]): Record<string, TreeOverride> {
  if (input === undefined) return {};
  if (!isRecord(input)) {
    warnings.push('スキルツリーの手動ステータスの形式が不正なため空にしました');
    return {};
  }
  const result: Record<string, TreeOverride> = {};
  let invalid = 0;
  for (const [nodeId, status] of Object.entries(input)) {
    if (nodeId !== '' && (status === 'acquired' || status === 'learning')) result[nodeId] = status;
    else invalid += 1;
  }
  if (invalid > 0) warnings.push(`スキルツリーの手動ステータスのうち不正な ${invalid} 件を除外しました`);
  return result;
}

/**
 * 外部から来たデータ（localStorage・インポートしたJSON）を検証する。
 * 不正な項目は捨てて warnings に記録する。全体が不正なら ok: false を返す。
 * マスタにないIDは残す（マスタ更新に備える。計算では無視される）。
 */
export function validateUserData(input: unknown, now: string = new Date().toISOString()): ValidationResult {
  if (!isRecord(input)) {
    return { ok: false, error: 'SkillCompass のデータ形式ではありません' };
  }
  if (input.schemaVersion !== SCHEMA_VERSION) {
    return {
      ok: false,
      error:
        input.schemaVersion === undefined
          ? 'SkillCompass のデータ形式ではありません（schemaVersion がありません）'
          : `対応していないデータのバージョンです（schemaVersion: ${String(input.schemaVersion)}）`,
    };
  }

  const warnings: string[] = [];
  const data: UserData = {
    schemaVersion: SCHEMA_VERSION,
    profile: validateProfile(input.profile, warnings),
    skills: validateList(input.skills, 'スキル', parseSkill, (s) => s.skillId, warnings),
    certifications: validateList(input.certifications, '資格', parseCertification, (c) => c.certId, warnings),
    milestones: validateList(input.milestones, 'マイルストーン', parseMilestone, (m) => m.id, warnings),
    treeOverrides: validateTreeOverrides(input.treeOverrides, warnings),
    updatedAt:
      typeof input.updatedAt === 'string' && !Number.isNaN(Date.parse(input.updatedAt)) ? input.updatedAt : now,
  };
  return { ok: true, data, warnings };
}

/** JSON 文字列を解析して検証する（壊れたJSONでも例外を投げない） */
export function parseUserDataJson(text: string): ValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'JSON として読み込めませんでした。ファイルが壊れていないか確認してください' };
  }
  return validateUserData(parsed);
}

// ---------------------------------------------------------------------------
// localStorage
// ---------------------------------------------------------------------------

/** ブラウザの localStorage（使えない環境では null） */
export function getBrowserStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export type LoadResult =
  | { status: 'empty' }
  | { status: 'loaded'; data: UserData; warnings: string[] }
  | { status: 'error'; error: string };

/** 保存済みデータを復元する */
export function loadUserData(storage: StorageLike | null): LoadResult {
  if (!storage) return { status: 'empty' };
  let text: string | null;
  try {
    text = storage.getItem(STORAGE_KEY);
  } catch {
    return { status: 'error', error: '保存データを読み込めませんでした（ブラウザのストレージが使えません）' };
  }
  if (text === null) return { status: 'empty' };
  const result = parseUserDataJson(text);
  if (!result.ok) return { status: 'error', error: `保存データを読み込めませんでした: ${result.error}` };
  return { status: 'loaded', data: result.data, warnings: result.warnings };
}

/** データを保存する。失敗（容量超過など）したら false */
export function saveUserData(storage: StorageLike | null, data: UserData): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/** 保存データを削除する */
export function clearUserData(storage: StorageLike | null): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // 削除できなくても画面上のデータは初期化されるため無視する
  }
}

// ---------------------------------------------------------------------------
// JSON エクスポート
// ---------------------------------------------------------------------------

/** エクスポート用のファイル名（skillcompass-YYYYMMDD.json） */
export function exportFileName(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `skillcompass-${y}${m}${d}.json`;
}

export function serializeUserData(data: UserData): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}

/** JSON ファイルとしてダウンロードさせる（ブラウザ専用） */
export function downloadUserDataJson(data: UserData, date: Date = new Date()): void {
  const blob = new Blob([serializeUserData(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = exportFileName(date);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

// ---------------------------------------------------------------------------
// シェアURL
// ---------------------------------------------------------------------------

/** シェア用文字列の形式の版。形式を変えたら上げる */
export const SHARE_FORMAT_VERSION = 1;
/** URL 全体の長さの目安 */
export const SHARE_URL_SOFT_LIMIT = 2000;

/**
 * キー名を省いた配列形式。表示名とメモ（スキルのエピソード・マイルストーンの note）は含めない。
 * [版, [経験年数, 役割レベル, エリア, 英語力, 目標職種ID|0],
 *  [[スキルID, Lv, 年数]...], [[資格ID, ステータス, 取得年月|0, 予定年月|0]...],
 *  [[年月, タイトル]...], [[ノードID, 0=習得済み|1=学習中]...]]
 * 役割レベル等の列挙値は定数配列の添字にする。
 */
export type ShareTuple = [
  number,
  [number, number, number, number, string | 0],
  [string, number, number][],
  [string, number, string | 0, string | 0][],
  [string, string][],
  [string, number][],
];

export function toShareTuple(user: UserData): ShareTuple {
  const p = user.profile;
  return [
    SHARE_FORMAT_VERSION,
    [
      p.yearsOfExperience,
      ROLE_LEVELS.indexOf(p.roleLevel),
      AREAS.indexOf(p.area),
      ENGLISH_LEVELS.indexOf(p.english),
      p.targetRoleId ?? 0,
    ],
    user.skills.map((s) => [s.skillId, s.level, s.years]),
    user.certifications.map((c) => [
      c.certId,
      CERTIFICATION_STATUSES.indexOf(c.status),
      c.acquiredAt ?? 0,
      c.plannedAt ?? 0,
    ]),
    user.milestones.map((m) => [m.date, m.title]),
    Object.entries(user.treeOverrides).map(([nodeId, status]) => [nodeId, status === 'acquired' ? 0 : 1]),
  ];
}

function arrayAt(value: unknown, index: number): unknown {
  return Array.isArray(value) ? (value as unknown[])[index] : undefined;
}

function arrayOrEmpty(value: unknown): unknown[] {
  return Array.isArray(value) ? (value as unknown[]) : [];
}

/** 配列形式を UserData の形に戻して検証する（不正な項目は validateUserData が落とす） */
export function fromShareTuple(tuple: unknown, now: string = new Date().toISOString()): ValidationResult {
  if (!Array.isArray(tuple) || tuple[0] !== SHARE_FORMAT_VERSION) {
    return { ok: false, error: '共有データの形式が正しくないか、対応していない版です' };
  }
  const profile = arrayAt(tuple, 1);
  const enumAt = <T>(list: readonly T[], i: number): T | undefined => {
    const index = arrayAt(profile, i);
    return typeof index === 'number' ? list[index] : undefined;
  };
  const target = arrayAt(profile, 4);
  const draft = {
    schemaVersion: SCHEMA_VERSION,
    profile: {
      displayName: '',
      yearsOfExperience: arrayAt(profile, 0),
      roleLevel: enumAt(ROLE_LEVELS, 1),
      area: enumAt(AREAS, 2),
      english: enumAt(ENGLISH_LEVELS, 3),
      targetRoleId: typeof target === 'string' ? target : null,
    },
    skills: arrayOrEmpty(arrayAt(tuple, 2)).map((s) => ({
      skillId: arrayAt(s, 0),
      level: arrayAt(s, 1),
      years: arrayAt(s, 2),
      memo: '',
    })),
    certifications: arrayOrEmpty(arrayAt(tuple, 3)).map((c) => {
      const statusIndex = arrayAt(c, 1);
      const acquiredAt = arrayAt(c, 2);
      const plannedAt = arrayAt(c, 3);
      return {
        certId: arrayAt(c, 0),
        status: typeof statusIndex === 'number' ? CERTIFICATION_STATUSES[statusIndex] : undefined,
        ...(acquiredAt ? { acquiredAt } : {}),
        ...(plannedAt ? { plannedAt } : {}),
      };
    }),
    milestones: arrayOrEmpty(arrayAt(tuple, 4)).map((m, i) => ({
      id: `shared-${i + 1}`,
      date: arrayAt(m, 0),
      title: arrayAt(m, 1),
      note: '',
    })),
    treeOverrides: Object.fromEntries(
      arrayOrEmpty(arrayAt(tuple, 5)).map((o) => [
        String(arrayAt(o, 0) ?? ''),
        arrayAt(o, 1) === 0 ? 'acquired' : arrayAt(o, 1) === 1 ? 'learning' : '',
      ]),
    ),
    updatedAt: now,
  };
  return validateUserData(draft, now);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(text: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) throw new Error('invalid base64url');
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function transform(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const piped = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(piped).arrayBuffer());
}

/** シェア用のURLセーフな文字列にする（deflate-raw で圧縮して base64url） */
export async function encodeShareData(user: UserData): Promise<string> {
  const json = JSON.stringify(toShareTuple(user));
  const compressed = await transform(new TextEncoder().encode(json), new CompressionStream('deflate-raw'));
  return bytesToBase64Url(compressed);
}

/** シェア用文字列を UserData に戻す。壊れた文字列でも例外は投げず ok: false を返す */
export async function decodeShareData(text: string, now: string = new Date().toISOString()): Promise<ValidationResult> {
  const error: ValidationResult = { ok: false, error: '共有URLのデータを読み込めませんでした。URLが途中で切れていないか確認してください' };
  if (text === '') return error;
  let json: string;
  try {
    const bytes = await transform(base64UrlToBytes(text), new DecompressionStream('deflate-raw'));
    json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return error;
  }
  let tuple: unknown;
  try {
    tuple = JSON.parse(json);
  } catch {
    return error;
  }
  return fromShareTuple(tuple, now);
}
