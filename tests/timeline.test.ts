import { describe, expect, it } from 'vitest';
import { buildTimeline, toYearMonth } from '../src/utils/timeline';
import { loadMaster, makeUser } from './helpers';

const master = loadMaster();

describe('buildTimeline', () => {
  it('取得済み資格・マイルストーン・受験予定を日付順に並べ、未来を判定する', () => {
    const user = makeUser({
      certifications: [
        { certId: 'cka', status: 'planned', plannedAt: '2027-04' },
        { certId: 'aws_saa', status: 'acquired', acquiredAt: '2025-06' },
        { certId: 'ccna', status: 'studying' },
        { certId: 'sg', status: 'acquired', acquiredAt: '2020-10' },
      ],
      milestones: [
        { id: 'm1', date: '2025-06', title: 'クラウド移行', note: 'メモ' },
        { id: 'm2', date: '2018-04', title: '入社', note: '' },
      ],
    });
    const { entries, undatedCertCount } = buildTimeline(user, master, '2026-12');
    expect(entries.map((e) => e.key)).toEqual(['ms:m2', 'ca:sg', 'ca:aws_saa', 'ms:m1', 'cp:cka']);
    expect(entries.map((e) => e.future)).toEqual([false, false, false, false, true]);
    expect(entries.find((e) => e.key === 'ca:aws_saa')?.title).toBe(
      master.certifications.certifications.find((c) => c.id === 'aws_saa')?.name,
    );
    expect(undatedCertCount).toBe(0);
  });

  it('日付のない資格は数だけ返し、学習中は数えない。マスタにない資格はIDを表示名にする', () => {
    const user = makeUser({
      certifications: [
        { certId: 'aws_saa', status: 'acquired' },
        { certId: 'cka', status: 'planned' },
        { certId: 'ccna', status: 'studying' },
        { certId: 'unknown_cert', status: 'acquired', acquiredAt: '2024-01' },
      ],
    });
    const { entries, undatedCertCount } = buildTimeline(user, master, '2026-12');
    expect(undatedCertCount).toBe(2);
    expect(entries).toHaveLength(1);
    expect(entries[0]?.title).toBe('unknown_cert');
  });

  it('期日を過ぎた受験予定は過去側に入る。空のデータは空配列', () => {
    const user = makeUser({ certifications: [{ certId: 'cka', status: 'planned', plannedAt: '2026-01' }] });
    expect(buildTimeline(user, master, '2026-12').entries[0]?.future).toBe(false);
    expect(buildTimeline(makeUser(), master, '2026-12')).toEqual({ entries: [], undatedCertCount: 0 });
  });
});

describe('toYearMonth', () => {
  it('ゼロ埋めした YYYY-MM', () => {
    expect(toYearMonth(new Date(2026, 0, 15))).toBe('2026-01');
    expect(toYearMonth(new Date(2026, 11, 1))).toBe('2026-12');
  });
});
