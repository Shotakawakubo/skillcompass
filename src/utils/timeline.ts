// 資格・キャリアのタイムライン（純粋関数）

import type { MasterData, UserData } from '../types/skill';

export type TimelineKind = 'certAcquired' | 'milestone' | 'certPlanned';

export interface TimelineEntry {
  /** React の key に使う一意な文字列 */
  key: string;
  kind: TimelineKind;
  /** YYYY-MM */
  date: string;
  title: string;
  note: string;
  /** 現在の年月より後か */
  future: boolean;
}

export interface Timeline {
  /** 日付の古い順 */
  entries: TimelineEntry[];
  /** 日付がないため並べられなかった資格の件数（学習中は含めない） */
  undatedCertCount: number;
}

/** 同じ年月のときの並び順（実績を先、予定を後に） */
const KIND_ORDER: Record<TimelineKind, number> = { certAcquired: 0, milestone: 1, certPlanned: 2 };

/** Date から YYYY-MM（ローカル時刻） */
export function toYearMonth(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * 取得済み資格（取得年月）・マイルストーン・受験予定の資格（予定年月）を日付順に並べる。
 * currentYearMonth（YYYY-MM）より後の日付は future になる。
 */
export function buildTimeline(user: UserData, master: MasterData, currentYearMonth: string): Timeline {
  const certName = new Map(master.certifications.certifications.map((c) => [c.id, c.name]));
  const entries: TimelineEntry[] = [];
  let undatedCertCount = 0;

  user.certifications.forEach((cert) => {
    const name = certName.get(cert.certId) ?? cert.certId;
    if (cert.status === 'acquired') {
      if (cert.acquiredAt) {
        entries.push({
          key: `ca:${cert.certId}`,
          kind: 'certAcquired',
          date: cert.acquiredAt,
          title: name,
          note: '資格取得',
          future: cert.acquiredAt > currentYearMonth,
        });
      } else {
        undatedCertCount++;
      }
    } else if (cert.status === 'planned') {
      if (cert.plannedAt) {
        entries.push({
          key: `cp:${cert.certId}`,
          kind: 'certPlanned',
          date: cert.plannedAt,
          title: name,
          note: '受験予定',
          future: cert.plannedAt > currentYearMonth,
        });
      } else {
        undatedCertCount++;
      }
    }
  });

  for (const m of user.milestones) {
    entries.push({
      key: `ms:${m.id}`,
      kind: 'milestone',
      date: m.date,
      title: m.title,
      note: m.note,
      future: m.date > currentYearMonth,
    });
  }

  // Array.prototype.sort は安定ソートなので、同順位は追加した順序のまま
  entries.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
  });

  return { entries, undatedCertCount };
}
