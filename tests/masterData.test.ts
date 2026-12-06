import { describe, expect, it } from 'vitest';
import { AREAS, CATEGORY_IDS, ENGLISH_LEVELS, ROLE_LEVELS, TRACK_IDS } from '../src/types/skill';
import { loadMaster } from './helpers';

const master = loadMaster();
const skillIds = new Set(master.skills.skills.map((s) => s.id));
const certIds = new Set(master.certifications.certifications.map((c) => c.id));
const nodeIds = new Set(master.skillTree.nodes.map((n) => n.id));
const categorySet = new Set<string>(CATEGORY_IDS);

function duplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  return ids.filter((id) => (seen.has(id) ? true : (seen.add(id), false)));
}

describe('マスタ共通', () => {
  it('すべてのファイルに meta があり、note に「推定」を含む', () => {
    for (const file of [master.skills, master.certifications, master.roles, master.skillTree]) {
      expect(file.meta.version).toBeTruthy();
      expect(file.meta.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(file.meta.note).toContain('推定');
    }
  });
});

describe('skills.json', () => {
  it('6領域がちょうど定義されている', () => {
    expect(master.skills.categories.map((c) => c.id)).toEqual([...CATEGORY_IDS]);
  });

  it('スキルIDが重複しない', () => {
    expect(duplicates(master.skills.skills.map((s) => s.id))).toEqual([]);
  });

  it('スキルの領域が定義済みで、weight が正の数', () => {
    for (const s of master.skills.skills) {
      expect(categorySet.has(s.category), s.id).toBe(true);
      expect(s.weight, s.id).toBeGreaterThan(0);
    }
  });

  it('どの領域にもスキルが3件以上ある', () => {
    for (const id of CATEGORY_IDS) {
      expect(master.skills.skills.filter((s) => s.category === id).length, id).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('certifications.json', () => {
  it('資格IDが重複しない', () => {
    expect(duplicates(master.certifications.certifications.map((c) => c.id))).toEqual([]);
  });

  it('難易度・加算値・領域が妥当', () => {
    for (const c of master.certifications.certifications) {
      expect(c.difficulty, c.id).toBeGreaterThanOrEqual(1);
      expect(c.difficulty, c.id).toBeLessThanOrEqual(5);
      expect(c.salaryBonus, c.id).toBeGreaterThanOrEqual(0);
      expect(c.categories.length, c.id).toBeGreaterThan(0);
      for (const cat of c.categories) expect(categorySet.has(cat), `${c.id}:${cat}`).toBe(true);
      for (const [cat, v] of Object.entries(c.scoreBoost)) {
        expect(categorySet.has(cat), `${c.id}:${cat}`).toBe(true);
        expect(v, `${c.id}:${cat}`).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('roles.json', () => {
  const { adjustments, roles } = master.roles;

  it('職種IDが重複しない', () => {
    expect(duplicates(roles.map((r) => r.id))).toEqual([]);
  });

  it('補正係数がすべてのエリア・英語力・役割レベルに定義されている', () => {
    for (const a of AREAS) expect(adjustments.area[a], a).toBeGreaterThan(0);
    for (const e of ENGLISH_LEVELS) expect(adjustments.english[e], e).toBeGreaterThan(0);
    for (const l of ROLE_LEVELS) {
      const range = adjustments.levelExperience[l];
      expect(range.min, l).toBeLessThanOrEqual(range.max);
    }
    expect(adjustments.area.tokyo).toBe(1);
    expect(adjustments.certificationBonusCap).toBeGreaterThan(0);
  });

  it('基準値が0〜100で、少なくとも1領域は0より大きい', () => {
    for (const r of roles) {
      for (const id of CATEGORY_IDS) {
        expect(r.requirements[id], `${r.id}:${id}`).toBeGreaterThanOrEqual(0);
        expect(r.requirements[id], `${r.id}:${id}`).toBeLessThanOrEqual(100);
      }
      expect(CATEGORY_IDS.some((id) => r.requirements[id] > 0), r.id).toBe(true);
    }
  });

  it('キースキル・キー資格の参照切れがない', () => {
    for (const r of roles) {
      for (const id of r.keySkills) expect(skillIds.has(id), `${r.id}:${id}`).toBe(true);
      for (const id of r.keyCertifications) expect(certIds.has(id), `${r.id}:${id}`).toBe(true);
    }
  });

  it('年収レンジが min ≤ max かつ役割レベル順に単調増加', () => {
    for (const r of roles) {
      let prev = { min: 0, max: 0 };
      for (const l of ROLE_LEVELS) {
        const range = r.salaryByLevel[l];
        expect(range.min, `${r.id}:${l}`).toBeLessThanOrEqual(range.max);
        expect(range.min, `${r.id}:${l}`).toBeGreaterThanOrEqual(prev.min);
        expect(range.max, `${r.id}:${l}`).toBeGreaterThanOrEqual(prev.max);
        prev = range;
      }
    }
  });
});

describe('skill-tree.json', () => {
  const { tracks, nodes } = master.skillTree;

  it('4トラックが定義されている', () => {
    expect(tracks.map((t) => t.id)).toEqual([...TRACK_IDS]);
  });

  it('ノードIDが重複しない', () => {
    expect(duplicates(nodes.map((n) => n.id))).toEqual([]);
  });

  it('参照先のスキル・資格・前提ノードが存在する', () => {
    for (const n of nodes) {
      if (n.kind === 'skill') {
        expect(skillIds.has(n.refId), n.id).toBe(true);
        expect(n.requiredLevel, n.id).toBeGreaterThanOrEqual(1);
        expect(n.requiredLevel, n.id).toBeLessThanOrEqual(5);
      } else {
        expect(certIds.has(n.refId), n.id).toBe(true);
      }
      for (const p of n.prerequisites) expect(nodeIds.has(p), `${n.id}→${p}`).toBe(true);
    }
  });

  it('同じトラック内で座標が重複しない', () => {
    const keys = nodes.map((n) => `${n.track}:${n.position.col},${n.position.row}`);
    expect(duplicates(keys)).toEqual([]);
  });

  it('前提関係に循環がない', () => {
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const state = new Map<string, 'visiting' | 'done'>();
    const visit = (id: string, path: string[]): void => {
      const s = state.get(id);
      if (s === 'done') return;
      if (s === 'visiting') throw new Error(`循環参照: ${[...path, id].join(' → ')}`);
      state.set(id, 'visiting');
      for (const p of byId.get(id)?.prerequisites ?? []) visit(p, [...path, id]);
      state.set(id, 'done');
    };
    expect(() => {
      for (const n of nodes) visit(n.id, []);
    }).not.toThrow();
  });
});
