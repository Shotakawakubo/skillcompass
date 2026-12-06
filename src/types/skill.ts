// SkillCompass 全体の型定義（型の正本）

// ---------------------------------------------------------------------------
// 共通
// ---------------------------------------------------------------------------

/** 6領域のID */
export type CategoryId = 'infra_nw' | 'cloud' | 'security' | 'corp_it' | 'dev_auto' | 'design_pm';

/** 6領域のIDの並び順（レーダーチャートの軸順にも使う） */
export const CATEGORY_IDS: readonly CategoryId[] = [
  'infra_nw',
  'cloud',
  'security',
  'corp_it',
  'dev_auto',
  'design_pm',
];

/** 領域ごとの値（0〜100） */
export type CategoryScores = Record<CategoryId, number>;

/** マスタJSON共通のメタ情報 */
export interface MasterMeta {
  version: string;
  updatedAt: string;
  /** 出典の考え方と「推定値」である旨 */
  note: string;
}

/** 年収レンジ（万円） */
export interface SalaryRange {
  min: number;
  max: number;
}

// ---------------------------------------------------------------------------
// マスタデータ
// ---------------------------------------------------------------------------

export interface SkillCategory {
  id: CategoryId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface Skill {
  id: string;
  name: string;
  category: CategoryId;
  description: string;
  /** 領域スコアへの寄与の重み（標準1.0） */
  weight: number;
  tags: string[];
}

export interface SkillsFile {
  meta: MasterMeta;
  categories: SkillCategory[];
  skills: Skill[];
}

export interface Certification {
  id: string;
  name: string;
  issuer: string;
  categories: CategoryId[];
  /** 難易度 1〜5 */
  difficulty: number;
  /** 取得時に領域スコアへ足す点数 */
  scoreBoost: Partial<Record<CategoryId, number>>;
  /** 年収加算の目安（万円・推定） */
  salaryBonus: number;
  /** 更新制があるか */
  requiresRenewal: boolean;
}

export interface CertificationsFile {
  meta: MasterMeta;
  certifications: Certification[];
}

export type RoleLevel = 'junior' | 'middle' | 'senior' | 'lead' | 'manager';
export const ROLE_LEVELS: readonly RoleLevel[] = ['junior', 'middle', 'senior', 'lead', 'manager'];

export type Area = 'tokyo' | 'kanagawa' | 'osaka' | 'nagoya' | 'fukuoka' | 'remote' | 'other';
export const AREAS: readonly Area[] = ['tokyo', 'kanagawa', 'osaka', 'nagoya', 'fukuoka', 'remote', 'other'];

export type EnglishLevel = 'none' | 'reading' | 'business' | 'fluent';
export const ENGLISH_LEVELS: readonly EnglishLevel[] = ['none', 'reading', 'business', 'fluent'];

export interface RoleAdjustments {
  /** 勤務エリア別の係数（東京=1.0） */
  area: Record<Area, number>;
  /** 英語力別の係数 */
  english: Record<EnglishLevel, number>;
  /** 役割レベルごとの標準経験年数の幅 */
  levelExperience: Record<RoleLevel, { min: number; max: number }>;
  /** 経験年数補正の振れ幅（0.06 → ±3%） */
  experienceSpread: number;
  /** 資格加算の上限（万円） */
  certificationBonusCap: number;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  /** 6領域の基準値（0〜100。0の領域は評価しない） */
  requirements: CategoryScores;
  keySkills: string[];
  keyCertifications: string[];
  /** 役割レベル別の年収レンジ（万円・推定） */
  salaryByLevel: Record<RoleLevel, SalaryRange>;
}

export interface RolesFile {
  meta: MasterMeta;
  adjustments: RoleAdjustments;
  roles: Role[];
}

export type TrackId = 'network' | 'security' | 'cloud' | 'corporate';
export const TRACK_IDS: readonly TrackId[] = ['network', 'security', 'cloud', 'corporate'];

export interface SkillTreeTrack {
  id: TrackId;
  label: string;
  description: string;
}

export type SkillTreeNodeKind = 'skill' | 'certification';

export interface SkillTreeNode {
  id: string;
  track: TrackId;
  kind: SkillTreeNodeKind;
  /** kind が skill ならスキルID、certification なら資格ID */
  refId: string;
  /** スキルノードで習得済みとみなすレベル。資格ノードは null */
  requiredLevel: number | null;
  /** 前提ノードのID（他トラックのノードも指定可） */
  prerequisites: string[];
  /** トラック内の論理座標 */
  position: { col: number; row: number };
}

export interface SkillTreeFile {
  meta: MasterMeta;
  tracks: SkillTreeTrack[];
  nodes: SkillTreeNode[];
}

export interface MasterData {
  skills: SkillsFile;
  certifications: CertificationsFile;
  roles: RolesFile;
  skillTree: SkillTreeFile;
}

// ---------------------------------------------------------------------------
// ユーザーデータ
// ---------------------------------------------------------------------------

export const SCHEMA_VERSION = 1;

export interface UserProfile {
  /** シェアURLには含めない */
  displayName: string;
  yearsOfExperience: number;
  roleLevel: RoleLevel;
  area: Area;
  english: EnglishLevel;
  /** レーダーチャートに重ねる目標職種 */
  targetRoleId: string | null;
}

export type SkillLevel = 1 | 2 | 3 | 4 | 5;

export interface UserSkill {
  skillId: string;
  level: SkillLevel;
  /** 実務年数 */
  years: number;
  /** 実務エピソードメモ */
  memo: string;
}

export type CertificationStatus = 'acquired' | 'studying' | 'planned';
export const CERTIFICATION_STATUSES: readonly CertificationStatus[] = ['acquired', 'studying', 'planned'];

export interface UserCertification {
  certId: string;
  status: CertificationStatus;
  /** YYYY-MM */
  acquiredAt?: string;
  /** YYYY-MM */
  plannedAt?: string;
}

export interface Milestone {
  id: string;
  /** YYYY-MM */
  date: string;
  title: string;
  note: string;
}

export type TreeOverride = 'acquired' | 'learning';

export interface UserData {
  schemaVersion: typeof SCHEMA_VERSION;
  profile: UserProfile;
  skills: UserSkill[];
  certifications: UserCertification[];
  milestones: Milestone[];
  treeOverrides: Record<string, TreeOverride>;
  /** ISO 8601 */
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// 計算結果
// ---------------------------------------------------------------------------

export interface CategoryGap {
  category: CategoryId;
  required: number;
  current: number;
  /** 不足量（required - current） */
  shortfall: number;
}

export interface MatchBreakdown {
  /** 充足度 0〜1 */
  profileFit: number;
  /** キースキル保有率 0〜1 */
  keySkillRate: number;
  /** キー資格取得率 0〜1 */
  keyCertRate: number;
}

export interface RoleDiagnosis {
  roleId: string;
  roleName: string;
  /** マッチ度 0〜100 */
  match: number;
  breakdown: MatchBreakdown;
  /** 想定年収レンジ（万円・推定） */
  salary: SalaryRange;
  gaps: CategoryGap[];
  missingKeySkills: string[];
  missingKeyCertifications: string[];
}

export interface DiagnosisResult {
  categoryScores: CategoryScores;
  ranking: RoleDiagnosis[];
  best: RoleDiagnosis | null;
  skillCount: number;
  acquiredCertCount: number;
}

export interface WhatIfInput {
  addCertifications?: string[];
  addSkills?: { skillId: string; level: SkillLevel; years: number }[];
}

export interface RoleRankChange {
  roleId: string;
  beforeRank: number;
  afterRank: number;
  /** 正なら順位が上がった */
  rankDelta: number;
  beforeMatch: number;
  afterMatch: number;
  matchDelta: number;
}

export interface DiagnosisDiff {
  /** ベストマッチの年収差（万円） */
  bestSalaryDelta: { min: number; max: number };
  bestChanged: boolean;
  beforeBestId: string | null;
  afterBestId: string | null;
  roles: RoleRankChange[];
  categoryDelta: CategoryScores;
}

export type TreeNodeStatus = 'acquired' | 'learning' | 'recommended' | 'locked';
