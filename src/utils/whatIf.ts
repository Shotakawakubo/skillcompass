// What-If の候補づくりと入力の組み立て（純粋関数）

import type { DiagnosisResult, MasterData, SkillLevel, UserData, WhatIfInput } from '../types/skill';

/** What-If でスキルを追加するときのレベル・年数 */
export const WHATIF_SKILL_LEVEL: SkillLevel = 3;
export const WHATIF_SKILL_YEARS = 1;
/** 候補の優先度づけに使う上位職種の数 */
export const WHATIF_PRIORITY_ROLES = 3;

export interface WhatIfCandidate {
  id: string;
  name: string;
  /** 上位職種のキー資格・キースキルか */
  priority: boolean;
  /** スキルの現在のレベル（未保有は null。資格は常に null） */
  currentLevel: number | null;
  /** 資格の現在のステータス（学習中・受験予定のとき） */
  note: string;
}

export interface WhatIfCandidates {
  certifications: WhatIfCandidate[];
  skills: WhatIfCandidate[];
}

/**
 * 候補: 未取得の資格と、未保有または Lv.3 未満のスキル。
 * 上位職種のキー資格・キースキルを先頭にし、その中は上位職種の順、それ以外はマスタの順。
 */
export function buildWhatIfCandidates(user: UserData, master: MasterData, diagnosis: DiagnosisResult): WhatIfCandidates {
  const topRoles = diagnosis.ranking
    .slice(0, WHATIF_PRIORITY_ROLES)
    .map((d) => master.roles.roles.find((r) => r.id === d.roleId))
    .filter((r) => r !== undefined);

  const priorityOrder = (ids: string[][]): Map<string, number> => {
    const order = new Map<string, number>();
    for (const list of ids) for (const id of list) if (!order.has(id)) order.set(id, order.size);
    return order;
  };
  const certPriority = priorityOrder(topRoles.map((r) => r.keyCertifications));
  const skillPriority = priorityOrder(topRoles.map((r) => r.keySkills));

  const certStatus = new Map(user.certifications.map((c) => [c.certId, c.status]));
  const certifications: WhatIfCandidate[] = master.certifications.certifications
    .filter((c) => certStatus.get(c.id) !== 'acquired')
    .map((c) => {
      const status = certStatus.get(c.id);
      return {
        id: c.id,
        name: c.name,
        priority: certPriority.has(c.id),
        currentLevel: null,
        note: status === 'studying' ? '学習中' : status === 'planned' ? '受験予定' : '',
      };
    });

  const owned = new Map(user.skills.map((s) => [s.skillId, s.level]));
  const skills: WhatIfCandidate[] = master.skills.skills
    .filter((s) => (owned.get(s.id) ?? 0) < WHATIF_SKILL_LEVEL)
    .map((s) => {
      const level = owned.get(s.id) ?? null;
      return {
        id: s.id,
        name: s.name,
        priority: skillPriority.has(s.id),
        currentLevel: level,
        note: level === null ? '未保有' : `現在 Lv.${level}`,
      };
    });

  const byPriority = (order: Map<string, number>, list: WhatIfCandidate[]) =>
    list
      .map((c, index) => ({ c, index }))
      .sort((a, b) => {
        const pa = order.get(a.c.id);
        const pb = order.get(b.c.id);
        if (pa !== undefined && pb !== undefined) return pa - pb;
        if (pa !== undefined) return -1;
        if (pb !== undefined) return 1;
        return a.index - b.index;
      })
      .map(({ c }) => c);

  return { certifications: byPriority(certPriority, certifications), skills: byPriority(skillPriority, skills) };
}

/** チェックした資格・スキルから What-If の入力を作る（スキルは Lv.3・1年として追加） */
export function buildWhatIfInput(certIds: Iterable<string>, skillIds: Iterable<string>): WhatIfInput {
  return {
    addCertifications: [...certIds],
    addSkills: [...skillIds].map((skillId) => ({ skillId, level: WHATIF_SKILL_LEVEL, years: WHATIF_SKILL_YEARS })),
  };
}
