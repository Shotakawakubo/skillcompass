import { describe, expect, it } from 'vitest';
import { certificationDate, sortCertifications, sortMilestonesDesc } from '../src/utils/sorters';
import type { Milestone, UserCertification } from '../src/types/skill';

describe('sortCertifications', () => {
  it('取得済み（古い順）→ 学習中 → 受験予定（近い順）、日付なしは各グループの末尾', () => {
    const certs: UserCertification[] = [
      { certId: 'p2', status: 'planned', plannedAt: '2027-10' },
      { certId: 's1', status: 'studying' },
      { certId: 'a_none', status: 'acquired' },
      { certId: 'a2', status: 'acquired', acquiredAt: '2023-12' },
      { certId: 'p1', status: 'planned', plannedAt: '2027-03' },
      { certId: 'a1', status: 'acquired', acquiredAt: '2020-11' },
      { certId: 's2', status: 'studying' },
    ];
    const snapshot = JSON.stringify(certs);
    expect(sortCertifications(certs).map((c) => c.certId)).toEqual(['a1', 'a2', 'a_none', 's1', 's2', 'p1', 'p2']);
    expect(JSON.stringify(certs)).toBe(snapshot);
  });

  it('certificationDate はステータスに対応する年月を返す', () => {
    expect(certificationDate({ certId: 'x', status: 'acquired', acquiredAt: '2020-01', plannedAt: '2021-01' })).toBe('2020-01');
    expect(certificationDate({ certId: 'x', status: 'planned', acquiredAt: '2020-01', plannedAt: '2021-01' })).toBe('2021-01');
    expect(certificationDate({ certId: 'x', status: 'studying', acquiredAt: '2020-01' })).toBeUndefined();
  });
});

describe('sortMilestonesDesc', () => {
  it('新しい順、同じ年月は元の順序', () => {
    const ms: Milestone[] = [
      { id: 'a', date: '2020-04', title: 'a', note: '' },
      { id: 'b', date: '2024-10', title: 'b', note: '' },
      { id: 'c', date: '2022-04', title: 'c', note: '' },
      { id: 'd', date: '2024-10', title: 'd', note: '' },
    ];
    expect(sortMilestonesDesc(ms).map((m) => m.id)).toEqual(['b', 'd', 'c', 'a']);
  });
});
