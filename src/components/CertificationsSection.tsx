// 資格の一覧と追加・編集・削除

import { useMemo, useState } from 'react';
import { CERT_STATUS_LABELS } from '../constants/labels';
import type { CertificationStatus, UserCertification } from '../types/skill';
import { useMasterData } from '../state/MasterDataContext';
import { useUserData } from '../state/UserDataContext';
import { sortCertifications } from '../utils/sorters';
import { primaryButton } from './buttonStyles';
import { CertificationFormModal } from './CertificationFormModal';
import { smallButton, smallDangerButton } from './formStyles';

type ModalState = { mode: 'add' } | { mode: 'edit'; cert: UserCertification } | null;

const STATUS_BADGE: Record<CertificationStatus, string> = {
  acquired: 'bg-teal-700 text-white',
  studying: 'border border-amber-600 bg-amber-50 text-amber-900',
  planned: 'border border-dashed border-indigo-600 bg-indigo-50 text-indigo-900',
};

const STATUS_ICON: Record<CertificationStatus, string> = { acquired: '✓', studying: '◐', planned: '◇' };

function dateText(cert: UserCertification): string {
  if (cert.status === 'acquired') return cert.acquiredAt ? `${cert.acquiredAt} 取得` : '取得年月 未入力';
  if (cert.status === 'planned') return cert.plannedAt ? `${cert.plannedAt} 受験予定` : '予定年月 未入力';
  return '';
}

export function CertificationsSection() {
  const master = useMasterData();
  const { user, dispatch } = useUserData();
  const [modal, setModal] = useState<ModalState>(null);

  const certById = useMemo(
    () => new Map(master.certifications.certifications.map((c) => [c.id, c])),
    [master],
  );
  const sorted = useMemo(() => sortCertifications(user.certifications), [user.certifications]);
  const allRegistered = master.certifications.certifications.every((c) =>
    user.certifications.some((u) => u.certId === c.id),
  );
  const nameOf = (certId: string): string => certById.get(certId)?.name ?? `${certId}（マスタにない資格）`;

  const handleRemove = (cert: UserCertification): void => {
    if (window.confirm(`「${nameOf(cert.certId)}」を削除しますか？`)) {
      dispatch({ type: 'certification/remove', certId: cert.certId });
    }
  };

  return (
    <section aria-labelledby="certs-heading" className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="certs-heading" className="text-lg font-bold text-slate-900">
          資格（{user.certifications.length} 件）
        </h2>
        <button type="button" className={primaryButton} onClick={() => setModal({ mode: 'add' })} disabled={allRegistered}>
          ＋ 資格を追加
        </button>
      </div>
      <p className="mt-1 text-xs text-slate-600">
        領域スコアと想定年収に反映されるのは「取得済み」の資格だけです。学習中・受験予定は What-If の候補になります。
      </p>

      {sorted.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">登録された資格はありません。</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100 rounded-md border border-slate-200">
          {sorted.map((c) => (
            <li key={c.certId} className="flex flex-col gap-1 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{nameOf(c.certId)}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span className={`rounded px-1.5 py-0.5 font-semibold ${STATUS_BADGE[c.status]}`}>
                    <span aria-hidden="true">{STATUS_ICON[c.status]} </span>
                    {CERT_STATUS_LABELS[c.status]}
                  </span>
                  {dateText(c) && <span>{dateText(c)}</span>}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  className={smallButton}
                  aria-label={`${nameOf(c.certId)}を編集`}
                  onClick={() => setModal({ mode: 'edit', cert: c })}
                >
                  編集
                </button>
                <button
                  type="button"
                  className={smallDangerButton}
                  aria-label={`${nameOf(c.certId)}を削除`}
                  onClick={() => handleRemove(c)}
                >
                  削除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {modal && (
        <CertificationFormModal editing={modal.mode === 'edit' ? modal.cert : null} onClose={() => setModal(null)} />
      )}
    </section>
  );
}
