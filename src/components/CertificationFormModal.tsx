// 資格の追加・編集モーダル

import { useMemo, useState } from 'react';
import { CERT_STATUS_LABELS } from '../constants/labels';
import { CERTIFICATION_STATUSES } from '../types/skill';
import type { CertificationStatus, UserCertification } from '../types/skill';
import { useMasterData } from '../state/MasterDataContext';
import { useUserData } from '../state/UserDataContext';
import { validateCertificationForm } from '../utils/formValidation';
import type { CertificationFormField } from '../utils/formValidation';
import { FormField } from './FormField';
import { errorClass, inputClass, labelClass } from './formStyles';
import { FormModal } from './Modal';

interface CertificationFormModalProps {
  /** 編集する資格。null なら追加 */
  editing: UserCertification | null;
  onClose: () => void;
}

export function CertificationFormModal({ editing, onClose }: CertificationFormModalProps) {
  const master = useMasterData();
  const { user, dispatch } = useUserData();

  const certById = useMemo(
    () => new Map(master.certifications.certifications.map((c) => [c.id, c])),
    [master],
  );
  const knownIds = useMemo(() => new Set(certById.keys()), [certById]);
  const registeredIds = useMemo(() => new Set(user.certifications.map((c) => c.certId)), [user.certifications]);

  const [certId, setCertId] = useState(editing?.certId ?? '');
  const [status, setStatus] = useState<CertificationStatus | ''>(editing?.status ?? '');
  const [acquiredAt, setAcquiredAt] = useState(editing?.acquiredAt ?? '');
  const [plannedAt, setPlannedAt] = useState(editing?.plannedAt ?? '');
  const [errors, setErrors] = useState<Partial<Record<CertificationFormField, string>>>({});

  const selected = certById.get(certId);

  /** 追加時に選べる資格を主な領域ごとにまとめる */
  const groups = useMemo(
    () =>
      master.skills.categories
        .map((cat) => ({
          id: cat.id,
          label: cat.label,
          items: master.certifications.certifications.filter(
            (c) => c.categories[0] === cat.id && !registeredIds.has(c.id),
          ),
        }))
        .filter((g) => g.items.length > 0),
    [master, registeredIds],
  );

  const handleSubmit = (): void => {
    const result = validateCertificationForm(
      { certId, status, acquiredAt, plannedAt },
      knownIds,
      registeredIds,
      editing?.certId ?? null,
    );
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    dispatch(
      editing
        ? { type: 'certification/update', certification: result.value }
        : { type: 'certification/add', certification: result.value },
    );
    onClose();
  };

  const certHint = selected
    ? `${selected.issuer}・難易度 ${selected.difficulty}/5（推定）${selected.requiresRenewal ? '・更新制あり' : ''}`
    : undefined;

  return (
    <FormModal
      title={editing ? '資格を編集' : '資格を追加'}
      submitLabel={editing ? '保存' : '追加'}
      onClose={onClose}
      onSubmit={handleSubmit}
    >
      {editing ? (
        <div>
          <p className={labelClass}>資格</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">
            {selected?.name ?? `（マスタにない資格: ${editing.certId}）`}
          </p>
          {certHint && <p className="mt-1 text-xs text-slate-600">{certHint}</p>}
        </div>
      ) : (
        <FormField id="cert-id" label="資格" required error={errors.certId} hint={certHint}>
          {(describedBy) => (
            <select
              id="cert-id"
              className={inputClass}
              value={certId}
              aria-invalid={errors.certId ? true : undefined}
              aria-describedby={describedBy}
              onChange={(e) => setCertId(e.target.value)}
            >
              <option value="">選んでください</option>
              {groups.map((g) => (
                <optgroup key={g.id} label={g.label}>
                  {g.items.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          )}
        </FormField>
      )}

      <fieldset aria-describedby={errors.status ? 'cert-status-error' : undefined}>
        <legend className={labelClass}>
          ステータス<span className="ml-1 text-xs text-red-700">（必須）</span>
        </legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {CERTIFICATION_STATUSES.map((s) => (
            <label
              key={s}
              className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm ${
                status === s ? 'border-teal-700 bg-teal-50' : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="cert-status"
                value={s}
                checked={status === s}
                onChange={() => setStatus(s)}
                className="accent-teal-700"
              />
              {CERT_STATUS_LABELS[s]}
            </label>
          ))}
        </div>
        {errors.status && (
          <p id="cert-status-error" className={errorClass}>
            {errors.status}
          </p>
        )}
      </fieldset>

      {status === 'acquired' && (
        <FormField id="cert-acquired" label="取得年月" hint="任意。タイムラインに表示されます" error={errors.acquiredAt}>
          {(describedBy) => (
            <input
              id="cert-acquired"
              type="month"
              className={inputClass}
              value={acquiredAt}
              placeholder="YYYY-MM"
              aria-invalid={errors.acquiredAt ? true : undefined}
              aria-describedby={describedBy}
              onChange={(e) => setAcquiredAt(e.target.value)}
            />
          )}
        </FormField>
      )}

      {status === 'planned' && (
        <FormField id="cert-planned" label="受験予定年月" hint="任意" error={errors.plannedAt}>
          {(describedBy) => (
            <input
              id="cert-planned"
              type="month"
              className={inputClass}
              value={plannedAt}
              placeholder="YYYY-MM"
              aria-invalid={errors.plannedAt ? true : undefined}
              aria-describedby={describedBy}
              onChange={(e) => setPlannedAt(e.target.value)}
            />
          )}
        </FormField>
      )}
    </FormModal>
  );
}
