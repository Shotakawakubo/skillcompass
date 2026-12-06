// スキルの追加・編集モーダル

import { useMemo, useState } from 'react';
import { SKILL_LEVEL_DESCRIPTIONS } from '../constants/labels';
import type { CategoryId, SkillLevel, UserSkill } from '../types/skill';
import { useMasterData } from '../state/MasterDataContext';
import { useUserData } from '../state/UserDataContext';
import { MAX_MEMO_LENGTH, validateSkillForm } from '../utils/formValidation';
import type { SkillFormField } from '../utils/formValidation';
import { FormField } from './FormField';
import { errorClass, inputClass, labelClass } from './formStyles';
import { FormModal } from './Modal';

const LEVELS: readonly SkillLevel[] = [1, 2, 3, 4, 5];

interface SkillFormModalProps {
  /** 編集するスキル。null なら追加 */
  editing: UserSkill | null;
  onClose: () => void;
}

export function SkillFormModal({ editing, onClose }: SkillFormModalProps) {
  const master = useMasterData();
  const { user, dispatch } = useUserData();

  const skillById = useMemo(() => new Map(master.skills.skills.map((s) => [s.id, s])), [master]);
  const knownIds = useMemo(() => new Set(skillById.keys()), [skillById]);
  const registeredIds = useMemo(() => new Set(user.skills.map((s) => s.skillId)), [user.skills]);

  const [category, setCategory] = useState<CategoryId | ''>(
    editing ? (skillById.get(editing.skillId)?.category ?? '') : '',
  );
  const [skillId, setSkillId] = useState(editing?.skillId ?? '');
  const [level, setLevel] = useState<number>(editing?.level ?? 0);
  const [yearsText, setYearsText] = useState(editing ? String(editing.years) : '');
  const [memo, setMemo] = useState(editing?.memo ?? '');
  const [errors, setErrors] = useState<Partial<Record<SkillFormField, string>>>({});

  /** 追加時に選べるスキル（登録済みは除く） */
  const candidates = useMemo(
    () =>
      master.skills.skills.filter(
        (s) => !registeredIds.has(s.id) && (category === '' || s.category === category),
      ),
    [master, registeredIds, category],
  );

  const selected = skillById.get(skillId);

  const handleCategory = (value: CategoryId | ''): void => {
    setCategory(value);
    const current = skillById.get(skillId);
    if (current && value !== '' && current.category !== value) setSkillId('');
  };

  const handleSubmit = (): void => {
    const result = validateSkillForm({ skillId, level, yearsText, memo }, knownIds, registeredIds, editing?.skillId ?? null);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    dispatch(editing ? { type: 'skill/update', skill: result.value } : { type: 'skill/add', skill: result.value });
    onClose();
  };

  return (
    <FormModal
      title={editing ? 'スキルを編集' : 'スキルを追加'}
      submitLabel={editing ? '保存' : '追加'}
      onClose={onClose}
      onSubmit={handleSubmit}
    >
      {editing ? (
        <div>
          <p className={labelClass}>スキル</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">
            {selected?.name ?? `（マスタにないスキル: ${editing.skillId}）`}
          </p>
          {selected && <p className="mt-1 text-xs text-slate-600">{selected.description}</p>}
        </div>
      ) : (
        <>
          <FormField id="skill-category" label="領域で絞り込む">
            {(describedBy) => (
              <select
                id="skill-category"
                className={inputClass}
                value={category}
                aria-describedby={describedBy}
                onChange={(e) => handleCategory(e.target.value as CategoryId | '')}
              >
                <option value="">すべての領域</option>
                {master.skills.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </FormField>

          <FormField
            id="skill-id"
            label="スキル"
            required
            error={errors.skillId}
            hint={
              selected
                ? selected.description
                : candidates.length === 0
                  ? 'この領域のスキルはすべて登録済みです'
                  : undefined
            }
          >
            {(describedBy) => (
              <select
                id="skill-id"
                className={inputClass}
                value={skillId}
                aria-invalid={errors.skillId ? true : undefined}
                aria-describedby={describedBy}
                onChange={(e) => setSkillId(e.target.value)}
              >
                <option value="">選んでください</option>
                {master.skills.categories
                  .filter((c) => category === '' || c.id === category)
                  .map((c) => {
                    const items = candidates.filter((s) => s.category === c.id);
                    if (items.length === 0) return null;
                    return (
                      <optgroup key={c.id} label={c.label}>
                        {items.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
              </select>
            )}
          </FormField>
        </>
      )}

      <fieldset aria-describedby={errors.level ? 'skill-level-error' : undefined}>
        <legend className={labelClass}>
          熟練度<span className="ml-1 text-xs text-red-700">（必須）</span>
        </legend>
        <div className="mt-1 space-y-1">
          {LEVELS.map((lv) => (
            <label
              key={lv}
              className={`flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm ${
                level === lv ? 'border-teal-700 bg-teal-50' : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="skill-level"
                value={lv}
                checked={level === lv}
                onChange={() => setLevel(lv)}
                className="mt-1 accent-teal-700"
              />
              <span>
                <span className="font-semibold text-slate-900">Lv.{lv}</span>
                <span className="ml-2 text-slate-700">{SKILL_LEVEL_DESCRIPTIONS[lv]}</span>
              </span>
            </label>
          ))}
        </div>
        {errors.level && (
          <p id="skill-level-error" className={errorClass}>
            {errors.level}
          </p>
        )}
      </fieldset>

      <FormField id="skill-years" label="実務年数" required hint="小数も入力できます（例: 1.5）" error={errors.years}>
        {(describedBy) => (
          <input
            id="skill-years"
            type="text"
            inputMode="decimal"
            className={inputClass}
            value={yearsText}
            placeholder="例: 3"
            aria-invalid={errors.years ? true : undefined}
            aria-describedby={describedBy}
            onChange={(e) => setYearsText(e.target.value)}
          />
        )}
      </FormField>

      <FormField
        id="skill-memo"
        label="実務エピソード"
        hint="職務経歴書の出力に使います。共有URLには含まれません。"
        error={errors.memo}
      >
        {(describedBy) => (
          <textarea
            id="skill-memo"
            className={`${inputClass} min-h-24`}
            value={memo}
            maxLength={MAX_MEMO_LENGTH}
            placeholder="例: 拠点ネットワークの更改で設計から切り替えまでを担当"
            aria-invalid={errors.memo ? true : undefined}
            aria-describedby={describedBy}
            onChange={(e) => setMemo(e.target.value)}
          />
        )}
      </FormField>
    </FormModal>
  );
}
