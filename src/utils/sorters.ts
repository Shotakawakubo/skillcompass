// 一覧表示用の並べ替え（純粋関数。引数の配列は書き換えない）

import type { CertificationStatus, Milestone, UserCertification } from '../types/skill';

const STATUS_ORDER: Record<CertificationStatus, number> = { acquired: 0, studying: 1, planned: 2 };

/** 資格の日付（取得済みは取得年月、受験予定は予定年月） */
export function certificationDate(cert: UserCertification): string | undefined {
  if (cert.status === 'acquired') return cert.acquiredAt;
  if (cert.status === 'planned') return cert.plannedAt;
  return undefined;
}

/**
 * 資格を「取得済み（取得年月の古い順）→ 学習中 → 受験予定（予定年月の近い順）」に並べる。
 * 日付がないものは同じステータスの末尾に置き、同順位なら元の順序を保つ。
 */
export function sortCertifications(certs: readonly UserCertification[]): UserCertification[] {
  return certs
    .map((cert, index) => ({ cert, index }))
    .sort((a, b) => {
      const byStatus = STATUS_ORDER[a.cert.status] - STATUS_ORDER[b.cert.status];
      if (byStatus !== 0) return byStatus;
      const da = certificationDate(a.cert);
      const db = certificationDate(b.cert);
      if (da !== db) {
        if (da === undefined) return 1;
        if (db === undefined) return -1;
        return da < db ? -1 : 1;
      }
      return a.index - b.index;
    })
    .map(({ cert }) => cert);
}

/** マイルストーンを日付の新しい順に並べる（同じ年月なら元の順序） */
export function sortMilestonesDesc(milestones: readonly Milestone[]): Milestone[] {
  return milestones
    .map((m, index) => ({ m, index }))
    .sort((a, b) => (a.m.date === b.m.date ? a.index - b.index : a.m.date < b.m.date ? 1 : -1))
    .map(({ m }) => m);
}
