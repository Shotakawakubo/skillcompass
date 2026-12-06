// プロフィール設定（入力するとその場で保存される）

import { useState } from 'react';
import { AREA_LABELS, ENGLISH_LABELS, ROLE_LEVEL_LABELS } from '../constants/labels';
import { AREAS, ENGLISH_LEVELS, ROLE_LEVELS } from '../types/skill';
import type { Area, EnglishLevel, RoleLevel } from '../types/skill';
import { useMasterData } from '../state/MasterDataContext';
import { useUserData } from '../state/UserDataContext';
import { MAX_TITLE_LENGTH, parseYears, validateDisplayName } from '../utils/formValidation';
import { FormField } from './FormField';
import { inputClass } from './formStyles';

export function ProfileForm() {
  const master = useMasterData();
  const { user, dispatch } = useUserData();
  const { profile } = user;

  // 経験年数は入力途中の文字列（空欄など）を許すため、ローカルに持つ
  const [yearsText, setYearsText] = useState(String(profile.yearsOfExperience));
  const [syncedYears, setSyncedYears] = useState(profile.yearsOfExperience);
  const [yearsError, setYearsError] = useState<string | undefined>(undefined);

  // インポートなどで外から値が変わったら入力欄を合わせる
  if (profile.yearsOfExperience !== syncedYears) {
    setSyncedYears(profile.yearsOfExperience);
    setYearsText(String(profile.yearsOfExperience));
    setYearsError(undefined);
  }

  const nameError = validateDisplayName(profile.displayName) ?? undefined;
  const targetExists = profile.targetRoleId === null || master.roles.roles.some((r) => r.id === profile.targetRoleId);

  const handleYears = (text: string): void => {
    setYearsText(text);
    const result = parseYears(text);
    if (result.ok) {
      setYearsError(undefined);
      setSyncedYears(result.value);
      dispatch({ type: 'profile/update', patch: { yearsOfExperience: result.value } });
    } else {
      setYearsError(result.error);
    }
  };

  return (
    <section aria-labelledby="profile-heading" className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 id="profile-heading" className="text-lg font-bold text-slate-900">
        プロフィール
      </h2>
      <p className="mt-1 text-xs text-slate-600">入力した内容は自動で保存されます。表示名は共有URLには含まれません。</p>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField id="profile-name" label="表示名" error={nameError}>
          {(describedBy) => (
            <input
              id="profile-name"
              type="text"
              className={inputClass}
              value={profile.displayName}
              maxLength={MAX_TITLE_LENGTH}
              autoComplete="nickname"
              placeholder="例: 山田"
              aria-invalid={nameError ? true : undefined}
              aria-describedby={describedBy}
              onChange={(e) => dispatch({ type: 'profile/update', patch: { displayName: e.target.value } })}
            />
          )}
        </FormField>

        <FormField id="profile-years" label="IT業務の経験年数" hint="小数も入力できます（例: 2.5）" error={yearsError}>
          {(describedBy) => (
            <input
              id="profile-years"
              type="text"
              inputMode="decimal"
              className={inputClass}
              value={yearsText}
              aria-invalid={yearsError ? true : undefined}
              aria-describedby={describedBy}
              onChange={(e) => handleYears(e.target.value)}
            />
          )}
        </FormField>

        <FormField id="profile-level" label="役割レベル">
          {(describedBy) => (
            <select
              id="profile-level"
              className={inputClass}
              value={profile.roleLevel}
              aria-describedby={describedBy}
              onChange={(e) => dispatch({ type: 'profile/update', patch: { roleLevel: e.target.value as RoleLevel } })}
            >
              {ROLE_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {ROLE_LEVEL_LABELS[l]}
                </option>
              ))}
            </select>
          )}
        </FormField>

        <FormField id="profile-area" label="勤務エリア">
          {(describedBy) => (
            <select
              id="profile-area"
              className={inputClass}
              value={profile.area}
              aria-describedby={describedBy}
              onChange={(e) => dispatch({ type: 'profile/update', patch: { area: e.target.value as Area } })}
            >
              {AREAS.map((a) => (
                <option key={a} value={a}>
                  {AREA_LABELS[a]}
                </option>
              ))}
            </select>
          )}
        </FormField>

        <FormField id="profile-english" label="英語力">
          {(describedBy) => (
            <select
              id="profile-english"
              className={inputClass}
              value={profile.english}
              aria-describedby={describedBy}
              onChange={(e) => dispatch({ type: 'profile/update', patch: { english: e.target.value as EnglishLevel } })}
            >
              {ENGLISH_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {ENGLISH_LABELS[l]}
                </option>
              ))}
            </select>
          )}
        </FormField>

        <FormField
          id="profile-target"
          label="目標職種"
          hint="ダッシュボードのレーダーチャートに基準値を重ねて表示します"
          error={targetExists ? undefined : '登録されている目標職種が一覧にありません。選び直してください'}
        >
          {(describedBy) => (
            <select
              id="profile-target"
              className={inputClass}
              value={targetExists ? (profile.targetRoleId ?? '') : ''}
              aria-describedby={describedBy}
              onChange={(e) =>
                dispatch({ type: 'profile/update', patch: { targetRoleId: e.target.value === '' ? null : e.target.value } })
              }
            >
              <option value="">未設定</option>
              {master.roles.roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          )}
        </FormField>
      </div>
    </section>
  );
}
