// キャリアのマイルストーンの一覧と追加・編集・削除

import { useMemo, useState } from 'react';
import type { Milestone } from '../types/skill';
import { useUserData } from '../state/UserDataContext';
import { MAX_MEMO_LENGTH, MAX_TITLE_LENGTH, validateMilestoneForm } from '../utils/formValidation';
import type { MilestoneFormField } from '../utils/formValidation';
import { createId } from '../utils/id';
import { sortMilestonesDesc } from '../utils/sorters';
import { primaryButton } from './buttonStyles';
import { FormField } from './FormField';
import { inputClass, smallButton, smallDangerButton } from './formStyles';
import { FormModal } from './Modal';

function MilestoneFormModal({ editing, onClose }: { editing: Milestone | null; onClose: () => void }) {
  const { dispatch } = useUserData();
  const [date, setDate] = useState(editing?.date ?? '');
  const [title, setTitle] = useState(editing?.title ?? '');
  const [note, setNote] = useState(editing?.note ?? '');
  const [errors, setErrors] = useState<Partial<Record<MilestoneFormField, string>>>({});

  const handleSubmit = (): void => {
    const result = validateMilestoneForm({ date, title, note }, editing?.id ?? createId('ms'));
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    dispatch(
      editing ? { type: 'milestone/update', milestone: result.value } : { type: 'milestone/add', milestone: result.value },
    );
    onClose();
  };

  return (
    <FormModal
      title={editing ? 'マイルストーンを編集' : 'マイルストーンを追加'}
      submitLabel={editing ? '保存' : '追加'}
      onClose={onClose}
      onSubmit={handleSubmit}
    >
      <FormField id="ms-date" label="年月" required error={errors.date}>
        {(describedBy) => (
          <input
            id="ms-date"
            type="month"
            className={inputClass}
            value={date}
            placeholder="YYYY-MM"
            aria-invalid={errors.date ? true : undefined}
            aria-describedby={describedBy}
            onChange={(e) => setDate(e.target.value)}
          />
        )}
      </FormField>
      <FormField id="ms-title" label="タイトル" required error={errors.title}>
        {(describedBy) => (
          <input
            id="ms-title"
            type="text"
            className={inputClass}
            value={title}
            maxLength={MAX_TITLE_LENGTH}
            placeholder="例: 基盤更改プロジェクトのリーダーを担当"
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={describedBy}
            onChange={(e) => setTitle(e.target.value)}
          />
        )}
      </FormField>
      <FormField id="ms-note" label="メモ" hint="共有URLには含まれません" error={errors.note}>
        {(describedBy) => (
          <textarea
            id="ms-note"
            className={`${inputClass} min-h-20`}
            value={note}
            maxLength={MAX_MEMO_LENGTH}
            aria-invalid={errors.note ? true : undefined}
            aria-describedby={describedBy}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </FormField>
    </FormModal>
  );
}

type ModalState = { mode: 'add' } | { mode: 'edit'; milestone: Milestone } | null;

export function MilestonesSection() {
  const { user, dispatch } = useUserData();
  const [modal, setModal] = useState<ModalState>(null);
  const sorted = useMemo(() => sortMilestonesDesc(user.milestones), [user.milestones]);

  const handleRemove = (m: Milestone): void => {
    if (window.confirm(`「${m.title}」を削除しますか？`)) dispatch({ type: 'milestone/remove', id: m.id });
  };

  return (
    <section aria-labelledby="milestones-heading" className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="milestones-heading" className="text-lg font-bold text-slate-900">
          キャリアのマイルストーン（{user.milestones.length} 件）
        </h2>
        <button type="button" className={primaryButton} onClick={() => setModal({ mode: 'add' })}>
          ＋ マイルストーンを追加
        </button>
      </div>
      <p className="mt-1 text-xs text-slate-600">異動・昇格・担当したプロジェクトなどを記録すると、タイムラインに表示されます。</p>

      {sorted.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">登録されたマイルストーンはありません。</p>
      ) : (
        <ol className="mt-3 divide-y divide-slate-100 rounded-md border border-slate-200">
          {sorted.map((m) => (
            <li key={m.id} className="flex flex-col gap-1 px-3 py-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm text-slate-900">
                  <time dateTime={m.date} className="mr-2 font-mono text-xs text-slate-600">
                    {m.date}
                  </time>
                  <span className="font-semibold">{m.title}</span>
                </p>
                {m.note && <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{m.note}</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  className={smallButton}
                  aria-label={`${m.title}を編集`}
                  onClick={() => setModal({ mode: 'edit', milestone: m })}
                >
                  編集
                </button>
                <button
                  type="button"
                  className={smallDangerButton}
                  aria-label={`${m.title}を削除`}
                  onClick={() => handleRemove(m)}
                >
                  削除
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      {modal && (
        <MilestoneFormModal editing={modal.mode === 'edit' ? modal.milestone : null} onClose={() => setModal(null)} />
      )}
    </section>
  );
}
