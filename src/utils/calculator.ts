// 年収・マッチ度・スキルツリー状態を計算する純粋関数群。
// どの関数も引数を書き換えない。

import { CATEGORY_IDS } from '../types/skill';
import type {
  CategoryGap,
  CategoryId,
  CategoryScores,
  Certification,
  DiagnosisDiff,
  DiagnosisResult,
  MasterData,
  Role,
  RoleDiagnosis,
  RoleRankChange,
  SalaryRange,
  Skill,
  TreeNodeStatus,
  UserData,
  UserSkill,
  WhatIfInput,
} from '../types/skill';

// ---------------------------------------------------------------------------
// アルゴリズムの形を決める定数
// ---------------------------------------------------------------------------

/** スキル1件の点 = Lv × この値 × 年数補正 × weight */
export const POINTS_PER_LEVEL = 15;
/** 実務0年のときの年数補正 */
export const YEARS_FACTOR_MIN = 0.7;
/** この年数以上で年数補正が1.0になる */
export const YEARS_FOR_FULL_FACTOR = 5;
/** 領域内で2件目以降の点を逓減させる比率（1件目100%、2件目50%、3件目25%…） */
export const SKILL_DECAY_RATE = 0.5;
/** 領域スコアの上限 */
export const MAX_CATEGORY_SCORE = 100;

/** マッチ度の重み */
export const MATCH_WEIGHTS = { profileFit: 0.7, keySkill: 0.15, keyCert: 0.15 } as const;
/** キースキルを満たしたとみなすレベル */
export const KEY_SKILL_FULL_LEVEL = 3;
/** キー資格取得率の分母の上限 */
export const KEY_CERT_TARGET_COUNT = 2;

/** マッチ度0%のときの年収係数（100%で1.0） */
export const MATCH_SALARY_FACTOR_MIN = 0.85;
/** 資格を「職種の主要領域」とみなす基準値の下限 */
export const PRIMARY_CATEGORY_THRESHOLD = 50;
/** 主要領域に関係する（キー資格ではない）資格の年収加算の比率 */
export const RELATED_CERT_BONUS_RATE = 0.5;
/** 年収を丸める単位（万円） */
export const SALARY_ROUND_UNIT = 10;

// ---------------------------------------------------------------------------
// 内部ヘルパー
// ---------------------------------------------------------------------------

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function emptyScores(): CategoryScores {
  return { infra_nw: 0, cloud: 0, security: 0, corp_it: 0, dev_auto: 0, design_pm: 0 };
}

function roundToUnit(value: number, unit: number): number {
  return Math.round(value / unit) * unit;
}

function skillMap(master: MasterData): Map<string, Skill> {
  return new Map(master.skills.skills.map((s) => [s.id, s]));
}

function certMap(master: MasterData): Map<string, Certification> {
  return new Map(master.certifications.certifications.map((c) => [c.id, c]));
}

/** 同じスキルIDが複数あるときはレベル・年数の高い方を採用したマップを返す */
function userSkillMap(user: UserData): Map<string, UserSkill> {
  const map = new Map<string, UserSkill>();
  for (const s of user.skills) {
    const prev = map.get(s.skillId);
    if (!prev || s.level > prev.level || (s.level === prev.level && s.years > prev.years)) {
      map.set(s.skillId, s);
    }
  }
  return map;
}

/** 取得済み資格IDの集合 */
function acquiredCertIds(user: UserData): Set<string> {
  return new Set(user.certifications.filter((c) => c.status === 'acquired').map((c) => c.certId));
}

// ---------------------------------------------------------------------------
// 5.1 領域スコア
// ---------------------------------------------------------------------------

/** 実務年数による補正（0年で0.7、5年以上で1.0の線形） */
export function calcYearsFactor(years: number): number {
  const y = clamp(Number.isFinite(years) ? years : 0, 0, YEARS_FOR_FULL_FACTOR);
  return YEARS_FACTOR_MIN + (1 - YEARS_FACTOR_MIN) * (y / YEARS_FOR_FULL_FACTOR);
}

/** スキル1件の点 */
export function calcSkillPoint(level: number, years: number, weight: number): number {
  return level * POINTS_PER_LEVEL * calcYearsFactor(years) * weight;
}

/** 6領域のスコア（0〜100の整数） */
export function calcCategoryScores(user: UserData, master: MasterData): CategoryScores {
  const skills = skillMap(master);
  const certs = certMap(master);

  const pointsByCategory = new Map<CategoryId, number[]>();
  for (const us of userSkillMap(user).values()) {
    const skill = skills.get(us.skillId);
    if (!skill) continue;
    const list = pointsByCategory.get(skill.category) ?? [];
    list.push(calcSkillPoint(us.level, us.years, skill.weight));
    pointsByCategory.set(skill.category, list);
  }

  const raw = emptyScores();
  for (const [category, points] of pointsByCategory) {
    const sorted = [...points].sort((a, b) => b - a);
    raw[category] = sorted.reduce((sum, p, i) => sum + p * SKILL_DECAY_RATE ** i, 0);
  }

  for (const certId of acquiredCertIds(user)) {
    const cert = certs.get(certId);
    if (!cert) continue;
    for (const id of CATEGORY_IDS) {
      raw[id] += cert.scoreBoost[id] ?? 0;
    }
  }

  const result = emptyScores();
  for (const id of CATEGORY_IDS) {
    result[id] = Math.round(clamp(raw[id], 0, MAX_CATEGORY_SCORE));
  }
  return result;
}

/** 領域ごとの実務年数の合計（ヒートマップ用。小数第1位に丸める。マスタにないスキルは無視） */
export function calcCategoryYears(user: UserData, master: MasterData): CategoryScores {
  const skills = skillMap(master);
  const result = emptyScores();
  for (const us of userSkillMap(user).values()) {
    const skill = skills.get(us.skillId);
    if (!skill) continue;
    result[skill.category] += Math.max(us.years, 0);
  }
  for (const id of CATEGORY_IDS) {
    result[id] = Math.round(result[id] * 10) / 10;
  }
  return result;
}

// ---------------------------------------------------------------------------
// 5.2 職種マッチ度
// ---------------------------------------------------------------------------

/** 充足度（0〜1）。基準値が0の領域は評価しない。基準を超えた分は加点しない */
export function calcProfileFit(scores: CategoryScores, requirements: CategoryScores): number {
  let weighted = 0;
  let total = 0;
  for (const id of CATEGORY_IDS) {
    const r = requirements[id];
    if (r <= 0) continue;
    weighted += r * Math.min(scores[id] / r, 1);
    total += r;
  }
  return total === 0 ? 1 : weighted / total;
}

/** キースキル保有率（0〜1）。Lv.3以上で1、それ未満は Lv/3、未保有は0 の平均 */
export function calcKeySkillRate(user: UserData, role: Role): number {
  if (role.keySkills.length === 0) return 1;
  const owned = userSkillMap(user);
  const sum = role.keySkills.reduce((acc, id) => {
    const s = owned.get(id);
    if (!s) return acc;
    return acc + Math.min(s.level / KEY_SKILL_FULL_LEVEL, 1);
  }, 0);
  return sum / role.keySkills.length;
}

/** キー資格取得率（0〜1）。取得数 ÷ min(2, キー資格数) */
export function calcKeyCertRate(user: UserData, role: Role): number {
  if (role.keyCertifications.length === 0) return 1;
  const acquired = acquiredCertIds(user);
  const count = role.keyCertifications.filter((id) => acquired.has(id)).length;
  return Math.min(count / Math.min(KEY_CERT_TARGET_COUNT, role.keyCertifications.length), 1);
}

/** 不足領域（不足量の大きい順） */
export function calcGaps(scores: CategoryScores, requirements: CategoryScores): CategoryGap[] {
  const gaps: CategoryGap[] = [];
  for (const id of CATEGORY_IDS) {
    const r = requirements[id];
    if (r <= 0 || scores[id] >= r) continue;
    gaps.push({ category: id, required: r, current: scores[id], shortfall: r - scores[id] });
  }
  return gaps.sort((a, b) => b.shortfall - a.shortfall);
}

/** 職種1件の診断 */
export function diagnoseRole(
  user: UserData,
  role: Role,
  master: MasterData,
  scores: CategoryScores = calcCategoryScores(user, master),
): RoleDiagnosis {
  const profileFit = calcProfileFit(scores, role.requirements);
  const keySkillRate = calcKeySkillRate(user, role);
  const keyCertRate = calcKeyCertRate(user, role);
  const match = Math.round(
    (MATCH_WEIGHTS.profileFit * profileFit +
      MATCH_WEIGHTS.keySkill * keySkillRate +
      MATCH_WEIGHTS.keyCert * keyCertRate) *
      100,
  );

  const owned = userSkillMap(user);
  const acquired = acquiredCertIds(user);

  return {
    roleId: role.id,
    roleName: role.name,
    match,
    breakdown: { profileFit, keySkillRate, keyCertRate },
    salary: estimateSalary(user, role, match, master),
    gaps: calcGaps(scores, role.requirements),
    missingKeySkills: role.keySkills.filter((id) => !owned.has(id)),
    missingKeyCertifications: role.keyCertifications.filter((id) => !acquired.has(id)),
  };
}

// ---------------------------------------------------------------------------
// 5.3 想定年収
// ---------------------------------------------------------------------------

/** 経験年数係数（役割レベルの標準年数幅の中の位置で ±spread/2） */
export function calcExperienceFactor(
  years: number,
  range: { min: number; max: number },
  spread: number,
): number {
  const width = range.max - range.min;
  const position = width <= 0 ? 0.5 : clamp((years - range.min) / width, 0, 1);
  return 1 + spread * (position - 0.5);
}

/** 資格による年収加算（万円、上限あり） */
export function calcCertificationBonus(user: UserData, role: Role, master: MasterData): number {
  const certs = certMap(master);
  let bonus = 0;
  for (const certId of acquiredCertIds(user)) {
    const cert = certs.get(certId);
    if (!cert) continue;
    if (role.keyCertifications.includes(cert.id)) {
      bonus += cert.salaryBonus;
    } else if (cert.categories.some((c) => role.requirements[c] >= PRIMARY_CATEGORY_THRESHOLD)) {
      bonus += cert.salaryBonus * RELATED_CERT_BONUS_RATE;
    }
  }
  return Math.min(bonus, master.roles.adjustments.certificationBonusCap);
}

/** 想定年収レンジ（万円・推定値） */
export function estimateSalary(user: UserData, role: Role, match: number, master: MasterData): SalaryRange {
  const adj = master.roles.adjustments;
  const { roleLevel, area, english, yearsOfExperience } = user.profile;
  const base = role.salaryByLevel[roleLevel];

  const matchFactor = MATCH_SALARY_FACTOR_MIN + (1 - MATCH_SALARY_FACTOR_MIN) * (clamp(match, 0, 100) / 100);
  const factor =
    matchFactor *
    (adj.area[area] ?? 1) *
    (adj.english[english] ?? 1) *
    calcExperienceFactor(yearsOfExperience, adj.levelExperience[roleLevel], adj.experienceSpread);
  const bonus = calcCertificationBonus(user, role, master);

  return {
    min: roundToUnit(base.min * factor + bonus, SALARY_ROUND_UNIT),
    max: roundToUnit(base.max * factor + bonus, SALARY_ROUND_UNIT),
  };
}

// ---------------------------------------------------------------------------
// 5.4 診断
// ---------------------------------------------------------------------------

/** 全職種を診断し、マッチ度の高い順（同率なら年収上限の高い順、次にID順）に並べる */
export function diagnose(user: UserData, master: MasterData): DiagnosisResult {
  const scores = calcCategoryScores(user, master);
  const ranking = master.roles.roles
    .map((role) => diagnoseRole(user, role, master, scores))
    .sort(
      (a, b) =>
        b.match - a.match || b.salary.max - a.salary.max || (a.roleId < b.roleId ? -1 : a.roleId > b.roleId ? 1 : 0),
    );

  const skills = skillMap(master);
  const certs = certMap(master);

  return {
    categoryScores: scores,
    ranking,
    best: ranking[0] ?? null,
    skillCount: [...userSkillMap(user).keys()].filter((id) => skills.has(id)).length,
    acquiredCertCount: [...acquiredCertIds(user)].filter((id) => certs.has(id)).length,
  };
}

// ---------------------------------------------------------------------------
// 5.5 What-If
// ---------------------------------------------------------------------------

/** What-If を適用した新しい UserData を返す（引数は変更しない） */
export function applyWhatIf(user: UserData, input: WhatIfInput): UserData {
  const certifications = user.certifications.map((c) => ({ ...c }));
  for (const certId of input.addCertifications ?? []) {
    const existing = certifications.find((c) => c.certId === certId);
    if (!existing) {
      certifications.push({ certId, status: 'acquired' });
    } else if (existing.status !== 'acquired') {
      existing.status = 'acquired';
      delete existing.plannedAt;
    }
  }

  const skills = user.skills.map((s) => ({ ...s }));
  for (const add of input.addSkills ?? []) {
    const existing = skills.find((s) => s.skillId === add.skillId);
    if (!existing) {
      skills.push({ skillId: add.skillId, level: add.level, years: add.years, memo: '' });
    } else {
      existing.level = add.level > existing.level ? add.level : existing.level;
      existing.years = Math.max(existing.years, add.years);
    }
  }

  return {
    ...user,
    profile: { ...user.profile },
    skills,
    certifications,
    milestones: user.milestones.map((m) => ({ ...m })),
    treeOverrides: { ...user.treeOverrides },
  };
}

/** 2つの診断結果の差分 */
export function diffDiagnosis(before: DiagnosisResult, after: DiagnosisResult): DiagnosisDiff {
  const beforeRank = new Map(before.ranking.map((r, i) => [r.roleId, { rank: i + 1, match: r.match }]));
  const roles: RoleRankChange[] = after.ranking.map((r, i) => {
    const b = beforeRank.get(r.roleId) ?? { rank: i + 1, match: r.match };
    return {
      roleId: r.roleId,
      beforeRank: b.rank,
      afterRank: i + 1,
      rankDelta: b.rank - (i + 1),
      beforeMatch: b.match,
      afterMatch: r.match,
      matchDelta: r.match - b.match,
    };
  });

  const categoryDelta = emptyScores();
  for (const id of CATEGORY_IDS) {
    categoryDelta[id] = after.categoryScores[id] - before.categoryScores[id];
  }

  const beforeSalary = before.best?.salary ?? { min: 0, max: 0 };
  const afterSalary = after.best?.salary ?? { min: 0, max: 0 };

  return {
    bestSalaryDelta: { min: afterSalary.min - beforeSalary.min, max: afterSalary.max - beforeSalary.max },
    bestChanged: (before.best?.roleId ?? null) !== (after.best?.roleId ?? null),
    beforeBestId: before.best?.roleId ?? null,
    afterBestId: after.best?.roleId ?? null,
    roles,
    categoryDelta,
  };
}

// ---------------------------------------------------------------------------
// 5.6 スキルツリーの状態
// ---------------------------------------------------------------------------

/** 全ノードの状態（acquired > learning > recommended > locked の優先順で判定） */
export function calcTreeStatuses(user: UserData, master: MasterData): Record<string, TreeNodeStatus> {
  const owned = userSkillMap(user);
  const certStatus = new Map(user.certifications.map((c) => [c.certId, c.status]));
  const nodes = master.skillTree.nodes;

  const base = new Map<string, 'acquired' | 'learning' | null>();
  for (const node of nodes) {
    const override = user.treeOverrides[node.id];
    if (override) {
      base.set(node.id, override);
      continue;
    }
    if (node.kind === 'skill') {
      const s = owned.get(node.refId);
      const required = node.requiredLevel ?? 1;
      base.set(node.id, !s ? null : s.level >= required ? 'acquired' : 'learning');
    } else {
      const status = certStatus.get(node.refId);
      base.set(node.id, status === undefined ? null : status === 'acquired' ? 'acquired' : 'learning');
    }
  }

  const result: Record<string, TreeNodeStatus> = {};
  for (const node of nodes) {
    const b = base.get(node.id) ?? null;
    if (b) {
      result[node.id] = b;
    } else {
      result[node.id] = node.prerequisites.every((p) => base.get(p) === 'acquired') ? 'recommended' : 'locked';
    }
  }
  return result;
}
