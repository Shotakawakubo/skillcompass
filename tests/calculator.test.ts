import { describe, expect, it } from 'vitest';
import {
  applyWhatIf,
  calcCategoryScores,
  calcCategoryYears,
  calcCertificationBonus,
  calcExperienceFactor,
  calcKeyCertRate,
  calcKeySkillRate,
  calcProfileFit,
  calcSkillPoint,
  calcTreeStatuses,
  calcYearsFactor,
  diagnose,
  diagnoseRole,
  diffDiagnosis,
  estimateSalary,
} from '../src/utils/calculator';
import type { CategoryScores, MasterData, Role } from '../src/types/skill';
import { loadMaster, makeUser } from './helpers';

const zero: CategoryScores = { infra_nw: 0, cloud: 0, security: 0, corp_it: 0, dev_auto: 0, design_pm: 0 };

/** 計算を手で追えるように小さく作ったマスタ */
function makeMiniMaster(): MasterData {
  const meta = { version: 't', updatedAt: '2026-12-06', note: '推定値（テスト用）' };
  const role: Role = {
    id: 'r_infra',
    name: 'テスト職種',
    description: '',
    requirements: { ...zero, infra_nw: 60, security: 40 },
    keySkills: ['s_linux', 's_fw'],
    keyCertifications: ['c_key1', 'c_key2', 'c_key3'],
    salaryByLevel: {
      junior: { min: 300, max: 400 },
      middle: { min: 400, max: 600 },
      senior: { min: 500, max: 700 },
      lead: { min: 600, max: 800 },
      manager: { min: 700, max: 900 },
    },
  };
  const role2: Role = {
    ...role,
    id: 'r_dev',
    name: 'テスト職種2',
    requirements: { ...zero, dev_auto: 50 },
    keySkills: ['s_py'],
    keyCertifications: [],
  };
  return {
    skills: {
      meta,
      categories: [],
      skills: [
        { id: 's_linux', name: 'Linux', category: 'infra_nw', description: '', weight: 1, tags: [] },
        { id: 's_net', name: 'NW', category: 'infra_nw', description: '', weight: 1, tags: [] },
        { id: 's_fw', name: 'FW', category: 'security', description: '', weight: 1, tags: [] },
        { id: 's_py', name: 'Python', category: 'dev_auto', description: '', weight: 2, tags: [] },
      ],
    },
    certifications: {
      meta,
      certifications: [
        { id: 'c_key1', name: 'K1', issuer: '', categories: ['infra_nw'], difficulty: 3, scoreBoost: { infra_nw: 10 }, salaryBonus: 20, requiresRenewal: false },
        { id: 'c_key2', name: 'K2', issuer: '', categories: ['infra_nw'], difficulty: 3, scoreBoost: { infra_nw: 5 }, salaryBonus: 20, requiresRenewal: false },
        { id: 'c_key3', name: 'K3', issuer: '', categories: ['infra_nw'], difficulty: 3, scoreBoost: {}, salaryBonus: 50, requiresRenewal: false },
        { id: 'c_rel', name: 'R', issuer: '', categories: ['infra_nw'], difficulty: 2, scoreBoost: {}, salaryBonus: 10, requiresRenewal: false },
        { id: 'c_other', name: 'O', issuer: '', categories: ['corp_it'], difficulty: 2, scoreBoost: { corp_it: 50 }, salaryBonus: 10, requiresRenewal: false },
      ],
    },
    roles: {
      meta,
      adjustments: {
        area: { tokyo: 1, kanagawa: 1, osaka: 0.9, nagoya: 0.9, fukuoka: 0.9, remote: 1, other: 0.8 },
        english: { none: 1, reading: 1, business: 1.1, fluent: 1.2 },
        levelExperience: {
          junior: { min: 0, max: 3 },
          middle: { min: 3, max: 7 },
          senior: { min: 6, max: 12 },
          lead: { min: 8, max: 15 },
          manager: { min: 10, max: 20 },
        },
        experienceSpread: 0.06,
        certificationBonusCap: 60,
      },
      roles: [role, role2],
    },
    skillTree: {
      meta,
      tracks: [],
      nodes: [
        { id: 't_linux', track: 'network', kind: 'skill', refId: 's_linux', requiredLevel: 3, prerequisites: [], position: { col: 0, row: 0 } },
        { id: 't_key1', track: 'network', kind: 'certification', refId: 'c_key1', requiredLevel: null, prerequisites: ['t_linux'], position: { col: 1, row: 0 } },
        { id: 't_fw', track: 'network', kind: 'skill', refId: 's_fw', requiredLevel: 2, prerequisites: ['t_key1'], position: { col: 2, row: 0 } },
        { id: 't_py', track: 'cloud', kind: 'skill', refId: 's_py', requiredLevel: 2, prerequisites: [], position: { col: 0, row: 0 } },
      ],
    },
  };
}

const mini = makeMiniMaster();
const miniRole = mini.roles.roles[0]!;

describe('年数補正とスキルの点', () => {
  it('0年で0.7、5年以上で1.0、間は線形', () => {
    expect(calcYearsFactor(0)).toBeCloseTo(0.7);
    expect(calcYearsFactor(2.5)).toBeCloseTo(0.85);
    expect(calcYearsFactor(5)).toBeCloseTo(1);
    expect(calcYearsFactor(10)).toBeCloseTo(1);
    expect(calcYearsFactor(-1)).toBeCloseTo(0.7);
  });

  it('点 = Lv × 15 × 年数補正 × weight', () => {
    expect(calcSkillPoint(3, 5, 1)).toBeCloseTo(45);
    expect(calcSkillPoint(2, 0, 2)).toBeCloseTo(42);
  });
});

describe('calcCategoryScores', () => {
  it('データがなければすべて0', () => {
    expect(calcCategoryScores(makeUser(), mini)).toEqual(zero);
  });

  it('同一領域は1件目100%、2件目50%で逓減する', () => {
    const user = makeUser({
      skills: [
        { skillId: 's_net', level: 2, years: 5, memo: '' }, // 30
        { skillId: 's_linux', level: 4, years: 5, memo: '' }, // 60
      ],
    });
    expect(calcCategoryScores(user, mini).infra_nw).toBe(75); // 60 + 30*0.5
  });

  it('取得済み資格だけ scoreBoost を足し、100で頭打ちにする', () => {
    const user = makeUser({
      skills: [{ skillId: 's_linux', level: 5, years: 5, memo: '' }], // 75
      certifications: [
        { certId: 'c_key1', status: 'acquired' }, // +10
        { certId: 'c_key2', status: 'studying' }, // 足さない
        { certId: 'c_other', status: 'acquired' }, // corp_it +50
      ],
    });
    const scores = calcCategoryScores(user, mini);
    expect(scores.infra_nw).toBe(85);
    expect(scores.corp_it).toBe(50);

    const many = makeUser({
      skills: [
        { skillId: 's_linux', level: 5, years: 5, memo: '' },
        { skillId: 's_net', level: 5, years: 5, memo: '' },
      ],
      certifications: [
        { certId: 'c_key1', status: 'acquired' },
        { certId: 'c_key2', status: 'acquired' },
      ],
    });
    expect(calcCategoryScores(many, mini).infra_nw).toBe(100);
  });

  it('マスタにないIDは無視する', () => {
    const user = makeUser({
      skills: [{ skillId: 'unknown', level: 5, years: 5, memo: '' }],
      certifications: [{ certId: 'unknown', status: 'acquired' }],
    });
    expect(calcCategoryScores(user, mini)).toEqual(zero);
  });

  it('引数を書き換えない', () => {
    const user = makeUser({ skills: [{ skillId: 's_linux', level: 3, years: 1, memo: '' }] });
    const snapshot = JSON.stringify(user);
    calcCategoryScores(user, mini);
    diagnose(user, mini);
    expect(JSON.stringify(user)).toBe(snapshot);
  });
});

describe('calcCategoryYears', () => {
  it('領域ごとに実務年数を合計し、マスタにないスキルは無視する', () => {
    const user = makeUser({
      skills: [
        { skillId: 's_linux', level: 2, years: 3.25, memo: '' },
        { skillId: 's_net', level: 2, years: 1.5, memo: '' },
        { skillId: 's_py', level: 2, years: 2, memo: '' },
        { skillId: 'unknown', level: 2, years: 10, memo: '' },
      ],
    });
    expect(calcCategoryYears(user, mini)).toEqual({ ...zero, infra_nw: 4.8, dev_auto: 2 });
  });

  it('データがなければすべて0', () => {
    expect(calcCategoryYears(makeUser(), mini)).toEqual(zero);
  });
});

describe('マッチ度', () => {
  it('充足度は基準値で重み付けし、超過分は加点しない', () => {
    const req = { ...zero, infra_nw: 60, security: 40 };
    expect(calcProfileFit({ ...zero, infra_nw: 100, security: 20 }, req)).toBeCloseTo((60 + 20) / 100);
    expect(calcProfileFit(zero, { ...zero })).toBe(1);
  });

  it('キースキル: Lv.3以上で1、未満は Lv/3、未保有は0', () => {
    const user = makeUser({ skills: [{ skillId: 's_linux', level: 4, years: 1, memo: '' }] });
    expect(calcKeySkillRate(user, miniRole)).toBeCloseTo(0.5);
    const user2 = makeUser({
      skills: [
        { skillId: 's_linux', level: 1, years: 1, memo: '' },
        { skillId: 's_fw', level: 2, years: 1, memo: '' },
      ],
    });
    expect(calcKeySkillRate(user2, miniRole)).toBeCloseTo((1 / 3 + 2 / 3) / 2);
  });

  it('キー資格: 取得数 ÷ min(2, キー資格数)、最大1', () => {
    const one = makeUser({ certifications: [{ certId: 'c_key1', status: 'acquired' }] });
    expect(calcKeyCertRate(one, miniRole)).toBeCloseTo(0.5);
    const three = makeUser({
      certifications: [
        { certId: 'c_key1', status: 'acquired' },
        { certId: 'c_key2', status: 'acquired' },
        { certId: 'c_key3', status: 'acquired' },
      ],
    });
    expect(calcKeyCertRate(three, miniRole)).toBe(1);
    const planned = makeUser({ certifications: [{ certId: 'c_key1', status: 'planned' }] });
    expect(calcKeyCertRate(planned, miniRole)).toBe(0);
  });

  it('マッチ度 = round((0.7×充足度 + 0.15×キースキル + 0.15×キー資格)×100)', () => {
    const user = makeUser({
      skills: [{ skillId: 's_linux', level: 4, years: 5, memo: '' }], // infra 60 → 充足度 0.6
      certifications: [{ certId: 'c_key3', status: 'acquired' }], // キー資格 0.5
    });
    const d = diagnoseRole(user, miniRole, mini);
    expect(d.breakdown.profileFit).toBeCloseTo(0.6);
    expect(d.match).toBe(Math.round((0.7 * 0.6 + 0.15 * 0.5 + 0.15 * 0.5) * 100));
    expect(d.gaps).toEqual([{ category: 'security', required: 40, current: 0, shortfall: 40 }]);
    expect(d.missingKeySkills).toEqual(['s_fw']);
    expect(d.missingKeyCertifications).toEqual(['c_key1', 'c_key2']);
  });
});

describe('想定年収', () => {
  it('経験年数係数は標準年数幅の中の位置で ±3%', () => {
    expect(calcExperienceFactor(3, { min: 3, max: 7 }, 0.06)).toBeCloseTo(0.97);
    expect(calcExperienceFactor(5, { min: 3, max: 7 }, 0.06)).toBeCloseTo(1);
    expect(calcExperienceFactor(30, { min: 3, max: 7 }, 0.06)).toBeCloseTo(1.03);
    expect(calcExperienceFactor(5, { min: 5, max: 5 }, 0.06)).toBeCloseTo(1);
  });

  it('資格加算: キー資格は全額、主要領域は半額、それ以外は0、上限あり', () => {
    const user = makeUser({
      certifications: [
        { certId: 'c_key1', status: 'acquired' }, // 20
        { certId: 'c_rel', status: 'acquired' }, // 10 * 0.5 = 5
        { certId: 'c_other', status: 'acquired' }, // 0
      ],
    });
    expect(calcCertificationBonus(user, miniRole, mini)).toBe(25);
    const capped = makeUser({
      certifications: [
        { certId: 'c_key1', status: 'acquired' },
        { certId: 'c_key2', status: 'acquired' },
        { certId: 'c_key3', status: 'acquired' },
      ],
    });
    expect(calcCertificationBonus(capped, miniRole, mini)).toBe(60);
  });

  it('マッチ度100%・東京・経験年数中央で基準レンジそのまま（10万円単位）', () => {
    const user = makeUser({ profile: { yearsOfExperience: 5 } });
    expect(estimateSalary(user, miniRole, 100, mini)).toEqual({ min: 400, max: 600 });
    expect(estimateSalary(user, miniRole, 0, mini)).toEqual({ min: 340, max: 510 });
  });

  it('エリア・英語係数がかかり、10万円単位に丸める', () => {
    const user = makeUser({ profile: { yearsOfExperience: 5, area: 'osaka', english: 'business' } });
    // 400 × 0.9 × 1.1 = 396 → 400、600 × 0.99 = 594 → 590
    expect(estimateSalary(user, miniRole, 100, mini)).toEqual({ min: 400, max: 590 });
  });
});

describe('diagnose', () => {
  it('マッチ度の高い順に並び、ベストマッチと件数を返す', () => {
    const user = makeUser({
      skills: [
        { skillId: 's_py', level: 3, years: 5, memo: '' },
        { skillId: 'unknown', level: 3, years: 5, memo: '' },
      ],
      certifications: [
        { certId: 'c_other', status: 'acquired' },
        { certId: 'c_key1', status: 'planned' },
      ],
    });
    const result = diagnose(user, mini);
    expect(result.best?.roleId).toBe('r_dev');
    expect(result.ranking.map((r) => r.roleId)).toEqual(['r_dev', 'r_infra']);
    expect(result.skillCount).toBe(1);
    expect(result.acquiredCertCount).toBe(1);
  });

  it('実マスタでも全職種が診断され、マッチ度は0〜100', () => {
    const master = loadMaster();
    const result = diagnose(makeUser(), master);
    expect(result.ranking).toHaveLength(master.roles.roles.length);
    for (const r of result.ranking) {
      expect(r.match).toBeGreaterThanOrEqual(0);
      expect(r.match).toBeLessThanOrEqual(100);
      expect(r.salary.min).toBeLessThanOrEqual(r.salary.max);
    }
  });
});

describe('What-If', () => {
  it('資格は取得済みとして追加・置き換え、スキルは高い方を採用する', () => {
    const user = makeUser({
      skills: [{ skillId: 's_linux', level: 4, years: 1, memo: 'メモ' }],
      certifications: [{ certId: 'c_key1', status: 'planned', plannedAt: '2027-03' }],
    });
    const snapshot = JSON.stringify(user);
    const after = applyWhatIf(user, {
      addCertifications: ['c_key1', 'c_key2'],
      addSkills: [
        { skillId: 's_linux', level: 3, years: 2 },
        { skillId: 's_fw', level: 3, years: 1 },
      ],
    });
    expect(JSON.stringify(user)).toBe(snapshot);
    expect(after.certifications).toEqual([
      { certId: 'c_key1', status: 'acquired' },
      { certId: 'c_key2', status: 'acquired' },
    ]);
    expect(after.skills).toEqual([
      { skillId: 's_linux', level: 4, years: 2, memo: 'メモ' },
      { skillId: 's_fw', level: 3, years: 1, memo: '' },
    ]);
  });

  it('diffDiagnosis が年収差・順位変化・領域スコア変化を返す', () => {
    const user = makeUser({ skills: [{ skillId: 's_py', level: 3, years: 5, memo: '' }] });
    const before = diagnose(user, mini);
    const after = diagnose(
      applyWhatIf(user, {
        addCertifications: ['c_key1', 'c_key2'],
        addSkills: [
          { skillId: 's_linux', level: 5, years: 5 },
          { skillId: 's_fw', level: 5, years: 5 },
        ],
      }),
      mini,
    );
    const diff = diffDiagnosis(before, after);
    expect(diff.categoryDelta.infra_nw).toBe(after.categoryScores.infra_nw);
    expect(diff.categoryDelta.dev_auto).toBe(0);
    const infra = diff.roles.find((r) => r.roleId === 'r_infra');
    expect(infra?.matchDelta).toBeGreaterThan(0);
    expect(diff.bestSalaryDelta.max).toBe((after.best?.salary.max ?? 0) - (before.best?.salary.max ?? 0));
    expect(diff.bestChanged).toBe(diff.beforeBestId !== diff.afterBestId);
  });
});

describe('calcTreeStatuses', () => {
  it('何もなければ前提なしは recommended、それ以外は locked', () => {
    expect(calcTreeStatuses(makeUser(), mini)).toEqual({
      t_linux: 'recommended',
      t_key1: 'locked',
      t_fw: 'locked',
      t_py: 'recommended',
    });
  });

  it('スキルのレベル・資格のステータスで acquired / learning を判定する', () => {
    const user = makeUser({
      skills: [
        { skillId: 's_linux', level: 3, years: 1, memo: '' },
        { skillId: 's_py', level: 1, years: 1, memo: '' },
      ],
      certifications: [{ certId: 'c_key1', status: 'studying' }],
    });
    expect(calcTreeStatuses(user, mini)).toEqual({
      t_linux: 'acquired',
      t_key1: 'learning',
      t_fw: 'locked',
      t_py: 'learning',
    });
  });

  it('手動ステータスが最優先で、前提の判定にも使われる', () => {
    const user = makeUser({
      skills: [{ skillId: 's_linux', level: 5, years: 1, memo: '' }],
      treeOverrides: { t_linux: 'learning', t_key1: 'acquired' },
    });
    expect(calcTreeStatuses(user, mini)).toEqual({
      t_linux: 'learning',
      t_key1: 'acquired',
      t_fw: 'recommended',
      t_py: 'recommended',
    });
  });

  it('実マスタの全ノードに状態が付く', () => {
    const master = loadMaster();
    const statuses = calcTreeStatuses(makeUser(), master);
    expect(Object.keys(statuses)).toHaveLength(master.skillTree.nodes.length);
  });
});
