// マスタJSON（public/data/*.json）の読み込み

import type {
  CertificationsFile,
  MasterData,
  RolesFile,
  SkillsFile,
  SkillTreeFile,
  UserData,
} from '../types/skill';
import { validateUserData } from './storage';

export const MASTER_FILES = {
  skills: 'skills.json',
  certifications: 'certifications.json',
  roles: 'roles.json',
  skillTree: 'skill-tree.json',
} as const;

export const SAMPLE_USER_FILE = 'sample-user.json';

export type FetchLike = (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export class MasterDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MasterDataError';
  }
}

function defaultBaseUrl(): string {
  return import.meta.env.BASE_URL;
}

function defaultFetch(): FetchLike {
  return (url) => fetch(url);
}

function dataUrl(baseUrl: string, fileName: string): string {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${base}data/${fileName}`;
}

async function fetchJson(fetchFn: FetchLike, url: string, fileName: string): Promise<unknown> {
  let res: Awaited<ReturnType<FetchLike>>;
  try {
    res = await fetchFn(url);
  } catch {
    throw new MasterDataError(`${fileName} を取得できませんでした（ネットワークを確認してください）`);
  }
  if (!res.ok) throw new MasterDataError(`${fileName} を取得できませんでした（HTTP ${res.status}）`);
  try {
    return await res.json();
  } catch {
    throw new MasterDataError(`${fileName} の形式が正しくありません`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 最低限の形（meta と必要な配列）を確認する。詳しい整合性は tests/masterData.test.ts で担保する */
function assertShape(fileName: string, json: unknown, arrayKeys: string[], objectKeys: string[] = []): void {
  if (!isRecord(json) || !isRecord(json.meta)) {
    throw new MasterDataError(`${fileName} の形式が正しくありません（meta がありません）`);
  }
  for (const key of arrayKeys) {
    if (!Array.isArray(json[key])) {
      throw new MasterDataError(`${fileName} の形式が正しくありません（${key} がありません）`);
    }
  }
  for (const key of objectKeys) {
    if (!isRecord(json[key])) {
      throw new MasterDataError(`${fileName} の形式が正しくありません（${key} がありません）`);
    }
  }
}

/** マスタ4ファイルを並列で取得する */
export async function loadMasterData(
  baseUrl: string = defaultBaseUrl(),
  fetchFn: FetchLike = defaultFetch(),
): Promise<MasterData> {
  const [skills, certifications, roles, skillTree] = await Promise.all([
    fetchJson(fetchFn, dataUrl(baseUrl, MASTER_FILES.skills), MASTER_FILES.skills),
    fetchJson(fetchFn, dataUrl(baseUrl, MASTER_FILES.certifications), MASTER_FILES.certifications),
    fetchJson(fetchFn, dataUrl(baseUrl, MASTER_FILES.roles), MASTER_FILES.roles),
    fetchJson(fetchFn, dataUrl(baseUrl, MASTER_FILES.skillTree), MASTER_FILES.skillTree),
  ]);

  assertShape(MASTER_FILES.skills, skills, ['categories', 'skills']);
  assertShape(MASTER_FILES.certifications, certifications, ['certifications']);
  assertShape(MASTER_FILES.roles, roles, ['roles'], ['adjustments']);
  assertShape(MASTER_FILES.skillTree, skillTree, ['tracks', 'nodes']);

  return {
    skills: skills as SkillsFile,
    certifications: certifications as CertificationsFile,
    roles: roles as RolesFile,
    skillTree: skillTree as SkillTreeFile,
  };
}

/** サンプルのユーザーデータを取得して検証する */
export async function loadSampleUserData(
  baseUrl: string = defaultBaseUrl(),
  fetchFn: FetchLike = defaultFetch(),
  now: string = new Date().toISOString(),
): Promise<UserData> {
  const json = await fetchJson(fetchFn, dataUrl(baseUrl, SAMPLE_USER_FILE), SAMPLE_USER_FILE);
  const result = validateUserData(json, now);
  if (!result.ok) throw new MasterDataError(`サンプルデータを読み込めませんでした: ${result.error}`);
  return { ...result.data, updatedAt: now };
}
