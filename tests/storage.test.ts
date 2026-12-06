import { describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  clearUserData,
  createEmptyUserData,
  exportFileName,
  isUserDataEmpty,
  isYearMonth,
  loadUserData,
  parseUserDataJson,
  saveUserData,
  serializeUserData,
  validateUserData,
} from '../src/utils/storage';
import type { StorageLike } from '../src/utils/storage';
import { loadMaster, makeUser, readDataJson } from './helpers';

const NOW = '2026-12-06T12:00:00.000Z';

class MemoryStorage implements StorageLike {
  readonly map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

class BrokenStorage implements StorageLike {
  getItem(): string | null {
    throw new Error('SecurityError');
  }
  setItem(): void {
    throw new Error('QuotaExceededError');
  }
  removeItem(): void {
    throw new Error('SecurityError');
  }
}

function fullUser() {
  return makeUser({
    profile: { displayName: '山田', yearsOfExperience: 8, roleLevel: 'senior', area: 'osaka', english: 'business', targetRoleId: 'sre' },
    skills: [
      { skillId: 'linux_admin', level: 4, years: 6, memo: 'メモ' },
      { skillId: 'aws', level: 2, years: 1.5, memo: '' },
    ],
    certifications: [
      { certId: 'ccna', status: 'acquired', acquiredAt: '2022-09' },
      { certId: 'aws_saa', status: 'studying' },
      { certId: 'nw', status: 'planned', plannedAt: '2027-10' },
    ],
    milestones: [{ id: 'm1', date: '2024-04', title: '異動', note: 'インフラ担当へ' }],
    treeOverrides: { n_linux: 'acquired', k_aws: 'learning' },
    updatedAt: '2026-12-01T00:00:00.000Z',
  });
}

describe('createEmptyUserData / isUserDataEmpty', () => {
  it('空データは検証を通り、空と判定される', () => {
    const empty = createEmptyUserData(NOW);
    expect(isUserDataEmpty(empty)).toBe(true);
    const result = validateUserData(empty, NOW);
    expect(result).toEqual({ ok: true, data: empty, warnings: [] });
  });

  it('スキルが1件でもあれば空ではない', () => {
    expect(isUserDataEmpty(makeUser({ skills: [{ skillId: 'aws', level: 1, years: 0, memo: '' }] }))).toBe(false);
    expect(isUserDataEmpty(makeUser({ treeOverrides: { n_linux: 'learning' } }))).toBe(false);
  });
});

describe('validateUserData', () => {
  it('正しいデータはそのまま通る（警告なし）', () => {
    const user = fullUser();
    const result = validateUserData(JSON.parse(JSON.stringify(user)), NOW);
    expect(result).toEqual({ ok: true, data: user, warnings: [] });
  });

  it('オブジェクトでない・schemaVersion が違うときはエラー', () => {
    for (const input of [null, 'text', 42, [], {}]) {
      expect(validateUserData(input, NOW).ok).toBe(false);
    }
    const v2 = validateUserData({ ...fullUser(), schemaVersion: 2 }, NOW);
    expect(v2.ok).toBe(false);
    if (!v2.ok) expect(v2.error).toContain('schemaVersion: 2');
  });

  it('不正なスキル（Lv範囲外・小数・年数不正・ID空）を捨てる', () => {
    const result = validateUserData(
      {
        schemaVersion: 1,
        skills: [
          { skillId: 'aws', level: 3, years: 2, memo: 'ok' },
          { skillId: 'gcp', level: 0, years: 1 },
          { skillId: 'gcp', level: 6, years: 1 },
          { skillId: 'gcp', level: 2.5, years: 1 },
          { skillId: 'gcp', level: 2, years: -1 },
          { skillId: 'gcp', level: 2, years: '3' },
          { skillId: '', level: 2, years: 1 },
          { skillId: 'gcp', level: 2, years: 1, memo: 123 },
          'aws',
          null,
        ],
      },
      NOW,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.skills).toEqual([{ skillId: 'aws', level: 3, years: 2, memo: 'ok' }]);
    expect(result.warnings).toContain('スキルのうち不正な 9 件を除外しました');
  });

  it('memo がなければ空文字を補い、重複したスキルは先勝ちで捨てる', () => {
    const result = validateUserData(
      {
        schemaVersion: 1,
        skills: [
          { skillId: 'aws', level: 3, years: 2 },
          { skillId: 'aws', level: 5, years: 9 },
        ],
      },
      NOW,
    );
    if (!result.ok) throw new Error(result.error);
    expect(result.data.skills).toEqual([{ skillId: 'aws', level: 3, years: 2, memo: '' }]);
    expect(result.warnings).toContain('スキルのうち重複した 1 件を除外しました');
  });

  it('不正なステータス・日付形式の資格を捨てる', () => {
    const result = validateUserData(
      {
        schemaVersion: 1,
        certifications: [
          { certId: 'ccna', status: 'acquired', acquiredAt: '2022-09' },
          { certId: 'ccnp', status: 'passed' },
          { certId: 'nw', status: 'planned', plannedAt: '2027-13' },
          { certId: 'sc', status: 'acquired', acquiredAt: '2022/09' },
          { certId: 'ap', status: 'acquired', acquiredAt: 202209 },
        ],
      },
      NOW,
    );
    if (!result.ok) throw new Error(result.error);
    expect(result.data.certifications).toEqual([{ certId: 'ccna', status: 'acquired', acquiredAt: '2022-09' }]);
    expect(result.warnings).toContain('資格のうち不正な 4 件を除外しました');
  });

  it('不正なマイルストーンを捨てる', () => {
    const result = validateUserData(
      {
        schemaVersion: 1,
        milestones: [
          { id: 'a', date: '2024-04', title: '配属' },
          { id: 'b', date: '2024-4', title: '日付不正' },
          { id: 'c', date: '2024-05', title: '' },
          { id: '', date: '2024-05', title: 'ID空' },
          { id: 'a', date: '2024-06', title: '重複' },
        ],
      },
      NOW,
    );
    if (!result.ok) throw new Error(result.error);
    expect(result.data.milestones).toEqual([{ id: 'a', date: '2024-04', title: '配属', note: '' }]);
    expect(result.warnings).toHaveLength(2);
  });

  it('不正なプロフィール項目は初期値に戻し、他の項目は残す', () => {
    const result = validateUserData(
      {
        schemaVersion: 1,
        profile: {
          displayName: '佐藤',
          yearsOfExperience: -3,
          roleLevel: 'cto',
          area: 'osaka',
          english: 'native',
          targetRoleId: 5,
        },
      },
      NOW,
    );
    if (!result.ok) throw new Error(result.error);
    expect(result.data.profile).toEqual({
      displayName: '佐藤',
      yearsOfExperience: 0,
      roleLevel: 'junior',
      area: 'osaka',
      english: 'none',
      targetRoleId: null,
    });
    expect(result.warnings).toHaveLength(4);
  });

  it('配列であるべき項目が配列でなければ空にする', () => {
    const result = validateUserData({ schemaVersion: 1, skills: 'x', certifications: {}, treeOverrides: [] }, NOW);
    if (!result.ok) throw new Error(result.error);
    expect(result.data.skills).toEqual([]);
    expect(result.data.certifications).toEqual([]);
    expect(result.data.treeOverrides).toEqual({});
    expect(result.warnings).toHaveLength(3);
  });

  it('ツリーの手動ステータスは acquired / learning だけ残す', () => {
    const result = validateUserData(
      { schemaVersion: 1, treeOverrides: { a: 'acquired', b: 'learning', c: 'locked', d: 1 } },
      NOW,
    );
    if (!result.ok) throw new Error(result.error);
    expect(result.data.treeOverrides).toEqual({ a: 'acquired', b: 'learning' });
  });

  it('マスタにないIDは残す', () => {
    const result = validateUserData(
      {
        schemaVersion: 1,
        skills: [{ skillId: 'future_skill', level: 2, years: 1 }],
        certifications: [{ certId: 'future_cert', status: 'studying' }],
      },
      NOW,
    );
    if (!result.ok) throw new Error(result.error);
    expect(result.data.skills[0]?.skillId).toBe('future_skill');
    expect(result.data.certifications[0]?.certId).toBe('future_cert');
  });

  it('updatedAt が不正なら現在時刻にする', () => {
    const result = validateUserData({ schemaVersion: 1, updatedAt: 'yesterday' }, NOW);
    if (!result.ok) throw new Error(result.error);
    expect(result.data.updatedAt).toBe(NOW);
  });

  it('入力を書き換えない', () => {
    const input = { schemaVersion: 1, skills: [{ skillId: 'aws', level: 3, years: 2 }, { skillId: 'x', level: 9, years: 1 }] };
    const snapshot = JSON.stringify(input);
    validateUserData(input, NOW);
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});

describe('isYearMonth', () => {
  it('YYYY-MM だけを受け付ける', () => {
    expect(isYearMonth('2026-01')).toBe(true);
    expect(isYearMonth('2026-12')).toBe(true);
    expect(isYearMonth('2026-00')).toBe(false);
    expect(isYearMonth('2026-1')).toBe(false);
    expect(isYearMonth('2026-01-01')).toBe(false);
    expect(isYearMonth(202601)).toBe(false);
  });
});

describe('parseUserDataJson', () => {
  it('壊れた JSON でも例外を投げずエラーを返す', () => {
    for (const text of ['', '{', 'not json', '{"schemaVersion":1,', '\u0000']) {
      const result = parseUserDataJson(text);
      expect(result.ok).toBe(false);
    }
  });

  it('JSON として正しくても形式が違えばエラー', () => {
    expect(parseUserDataJson('[]').ok).toBe(false);
    expect(parseUserDataJson('{"foo":1}').ok).toBe(false);
    expect(parseUserDataJson('null').ok).toBe(false);
  });

  it('エクスポートした JSON をインポートすると同じデータに戻る', () => {
    const user = fullUser();
    const result = parseUserDataJson(serializeUserData(user));
    expect(result).toEqual({ ok: true, data: user, warnings: [] });
  });
});

describe('localStorage の保存と復元', () => {
  it('保存したデータを復元すると一致する', () => {
    const storage = new MemoryStorage();
    const user = fullUser();
    expect(saveUserData(storage, user)).toBe(true);
    expect(storage.map.has(STORAGE_KEY)).toBe(true);
    expect(loadUserData(storage)).toEqual({ status: 'loaded', data: user, warnings: [] });
  });

  it('保存データがなければ empty', () => {
    expect(loadUserData(new MemoryStorage())).toEqual({ status: 'empty' });
    expect(loadUserData(null)).toEqual({ status: 'empty' });
  });

  it('壊れた保存データは error を返す', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, '{broken');
    expect(loadUserData(storage).status).toBe('error');
    storage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 99 }));
    expect(loadUserData(storage).status).toBe('error');
  });

  it('一部が不正な保存データは不正な項目を捨てて読み込む', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...fullUser(), skills: [{ skillId: 'aws', level: 3, years: 1, memo: '' }, { skillId: 'x', level: 7, years: 1 }] }),
    );
    const result = loadUserData(storage);
    expect(result.status).toBe('loaded');
    if (result.status === 'loaded') {
      expect(result.data.skills).toHaveLength(1);
      expect(result.warnings).toHaveLength(1);
    }
  });

  it('ストレージが使えなくても例外を投げない', () => {
    const storage = new BrokenStorage();
    expect(loadUserData(storage).status).toBe('error');
    expect(saveUserData(storage, fullUser())).toBe(false);
    expect(saveUserData(null, fullUser())).toBe(false);
    expect(() => clearUserData(storage)).not.toThrow();
  });

  it('clearUserData で保存データを消せる', () => {
    const storage = new MemoryStorage();
    saveUserData(storage, fullUser());
    clearUserData(storage);
    expect(loadUserData(storage)).toEqual({ status: 'empty' });
  });
});

describe('exportFileName', () => {
  it('skillcompass-YYYYMMDD.json 形式', () => {
    expect(exportFileName(new Date(2026, 0, 5))).toBe('skillcompass-20260105.json');
    expect(exportFileName(new Date(2026, 11, 31))).toBe('skillcompass-20261231.json');
  });
});

describe('sample-user.json', () => {
  it('検証を警告なしで通り、マスタのIDだけを参照する', () => {
    const result = validateUserData(readDataJson('sample-user.json'), NOW);
    if (!result.ok) throw new Error(result.error);
    expect(result.warnings).toEqual([]);

    const master = loadMaster();
    const skillIds = new Set(master.skills.skills.map((s) => s.id));
    const certIds = new Set(master.certifications.certifications.map((c) => c.id));
    const roleIds = new Set(master.roles.roles.map((r) => r.id));
    const nodeIds = new Set(master.skillTree.nodes.map((n) => n.id));

    for (const s of result.data.skills) expect(skillIds.has(s.skillId), s.skillId).toBe(true);
    for (const c of result.data.certifications) expect(certIds.has(c.certId), c.certId).toBe(true);
    for (const id of Object.keys(result.data.treeOverrides)) expect(nodeIds.has(id), id).toBe(true);
    if (result.data.profile.targetRoleId) expect(roleIds.has(result.data.profile.targetRoleId)).toBe(true);
    expect(isUserDataEmpty(result.data)).toBe(false);
  });
});
