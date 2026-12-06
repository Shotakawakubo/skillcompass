import { describe, expect, it } from 'vitest';
import { applyWhatIf, diagnose, diffDiagnosis } from '../src/utils/calculator';
import { WHATIF_SKILL_LEVEL, buildWhatIfCandidates, buildWhatIfInput } from '../src/utils/whatIf';
import { loadMaster, makeUser } from './helpers';

const master = loadMaster();

describe('buildWhatIfCandidates', () => {
  const user = makeUser({
    skills: [
      { skillId: 'aws', level: 4, years: 3, memo: '' },
      { skillId: 'linux_admin', level: 2, years: 1, memo: '' },
    ],
    certifications: [
      { certId: 'aws_saa', status: 'acquired' },
      { certId: 'cka', status: 'studying' },
    ],
  });
  const d = diagnose(user, master);
  const c = buildWhatIfCandidates(user, master, d);

  it('取得済み資格と Lv.3 以上のスキルは候補にしない', () => {
    expect(c.certifications.some((x) => x.id === 'aws_saa')).toBe(false);
    expect(c.certifications.find((x) => x.id === 'cka')?.note).toBe('学習中');
    expect(c.skills.some((x) => x.id === 'aws')).toBe(false);
    expect(c.skills.find((x) => x.id === 'linux_admin')?.currentLevel).toBe(2);
    expect(c.certifications).toHaveLength(master.certifications.certifications.length - 1);
  });

  it('上位職種のキー資格・キースキルが先頭に来る', () => {
    const top = master.roles.roles.find((r) => r.id === d.ranking[0]?.roleId);
    if (!top) throw new Error('ランキングが空');
    const firstNonPriority = c.certifications.findIndex((x) => !x.priority);
    const lastPriority = c.certifications.map((x) => x.priority).lastIndexOf(true);
    expect(lastPriority).toBeLessThan(firstNonPriority === -1 ? Infinity : firstNonPriority);
    for (const id of top.keyCertifications.filter((id) => id !== 'aws_saa')) {
      expect(c.certifications.find((x) => x.id === id)?.priority).toBe(true);
    }
  });
});

describe('buildWhatIfInput と再計算', () => {
  it('スキルは Lv.3・1年として追加される', () => {
    expect(buildWhatIfInput(new Set(['sg']), ['python'])).toEqual({
      addCertifications: ['sg'],
      addSkills: [{ skillId: 'python', level: WHATIF_SKILL_LEVEL, years: 1 }],
    });
  });

  it('キー資格を追加すると、その職種のマッチ度が下がらず、空の入力なら差分なし', () => {
    const user = makeUser({ skills: [{ skillId: 'aws', level: 3, years: 2, memo: '' }] });
    const before = diagnose(user, master);
    const same = diffDiagnosis(before, diagnose(applyWhatIf(user, buildWhatIfInput([], [])), master));
    expect(same.roles.every((r) => r.rankDelta === 0 && r.matchDelta === 0)).toBe(true);

    const after = diagnose(applyWhatIf(user, buildWhatIfInput(['aws_saa'], [])), master);
    const diff = diffDiagnosis(before, after);
    expect(diff.roles.every((r) => r.matchDelta >= 0)).toBe(true);
    expect(diff.roles.some((r) => r.matchDelta > 0)).toBe(true);
  });
});
