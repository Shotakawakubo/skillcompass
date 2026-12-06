import { describe, expect, it } from 'vitest';
import type { UserData } from '../src/types/skill';
import { SHARE_URL_SOFT_LIMIT, decodeShareData, encodeShareData, fromShareTuple, toShareTuple } from '../src/utils/storage';
import { makeUser, readDataJson } from './helpers';

const NOW = '2026-12-06T00:00:00.000Z';

function fullUser(): UserData {
  return makeUser({
    profile: { displayName: '秘密の名前', yearsOfExperience: 7.5, roleLevel: 'senior', area: 'osaka', english: 'business', targetRoleId: 'sre' },
    skills: [
      { skillId: 'aws', level: 4, years: 3.5, memo: '秘密のエピソード' },
      { skillId: 'linux_admin', level: 2, years: 1, memo: '' },
    ],
    certifications: [
      { certId: 'aws_saa', status: 'acquired', acquiredAt: '2025-06' },
      { certId: 'cka', status: 'planned', plannedAt: '2027-04' },
      { certId: 'ccna', status: 'studying' },
    ],
    milestones: [{ id: 'm1', date: '2024-04', title: 'クラウド移行', note: '秘密の補足' }],
    treeOverrides: { n_ccna: 'acquired', k_iac: 'learning' },
    updatedAt: NOW,
  });
}

/** 共有で落とす項目を取り除いた比較用データ */
function withoutPrivate(user: UserData): unknown {
  return {
    ...user,
    profile: { ...user.profile, displayName: '' },
    skills: user.skills.map((s) => ({ ...s, memo: '' })),
    milestones: user.milestones.map(({ date, title }) => ({ date, title })),
    updatedAt: NOW,
  };
}

describe('シェアURLのエンコード', () => {
  it('往復で一致する（表示名・メモ・マイルストーンID以外）', async () => {
    const user = fullUser();
    const encoded = await encodeShareData(user);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    const result = await decodeShareData(encoded, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.warnings).toEqual([]);
    expect(withoutPrivate(result.data)).toEqual(withoutPrivate(user));
  });

  it('表示名とメモは含めない', async () => {
    const encoded = await encodeShareData(fullUser());
    const json = JSON.stringify(toShareTuple(fullUser()));
    expect(json).not.toContain('秘密');
    const result = await decodeShareData(encoded, NOW);
    if (!result.ok) throw new Error(result.error);
    expect(result.data.profile.displayName).toBe('');
    expect(result.data.skills.every((s) => s.memo === '')).toBe(true);
    expect(result.data.milestones.every((m) => m.note === '')).toBe(true);
  });

  it('サンプルデータで URL 全体が目安の文字数に収まる', async () => {
    const sample = readDataJson('sample-user.json') as UserData;
    const encoded = await encodeShareData(sample);
    const url = `https://example.github.io/skillcompass/#/diagnosis?d=${encoded}`;
    expect(url.length).toBeLessThanOrEqual(SHARE_URL_SOFT_LIMIT);
  });

  it('壊れた文字列はエラーになり例外を投げない', async () => {
    const encoded = await encodeShareData(fullUser());
    for (const broken of ['', '!!!', 'abc', encoded.slice(0, Math.floor(encoded.length / 2)), `${encoded}x`]) {
      const result = await decodeShareData(broken, NOW);
      expect(result.ok).toBe(false);
    }
  });

  it('配列形式の不正な値は検証で落ちる', () => {
    const tuple = toShareTuple(fullUser());
    tuple[2].push(['bad_level', 9, 1]);
    tuple[3].push(['bad_status', 7, 0, 0]);
    tuple[5].push(['n_x', 5]);
    const result = fromShareTuple(tuple, NOW);
    if (!result.ok) throw new Error(result.error);
    expect(result.data.skills.map((s) => s.skillId)).toEqual(['aws', 'linux_admin']);
    expect(result.data.certifications.map((c) => c.certId)).toEqual(['aws_saa', 'cka', 'ccna']);
    expect(result.data.treeOverrides).toEqual({ n_ccna: 'acquired', k_iac: 'learning' });
    expect(result.warnings.length).toBe(3);
  });

  it('版が違う・配列でないものはエラー', () => {
    expect(fromShareTuple({}, NOW).ok).toBe(false);
    expect(fromShareTuple([99], NOW).ok).toBe(false);
  });
});
