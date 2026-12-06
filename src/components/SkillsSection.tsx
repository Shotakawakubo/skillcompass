// スキル一覧（領域でグループ化）と追加・編集・削除

import { useMemo, useState } from 'react';
import type { UserSkill } from '../types/skill';
import { useMasterData } from '../state/MasterDataContext';
import { useUserData } from '../state/UserDataContext';
import { primaryButton } from './buttonStyles';
import { smallButton, smallDangerButton } from './formStyles';
import { SkillFormModal } from './SkillFormModal';

type ModalState = { mode: 'add' } | { mode: 'edit'; skill: UserSkill } | null;

export function SkillsSection() {
  const master = useMasterData();
  const { user, dispatch } = useUserData();
  const [modal, setModal] = useState<ModalState>(null);

  const skillById = useMemo(() => new Map(master.skills.skills.map((s) => [s.id, s])), [master]);
  const allRegistered = master.skills.skills.every((s) => user.skills.some((u) => u.skillId === s.id));

  const groups = useMemo(() => {
    const known = master.skills.categories.map((c) => ({
      key: c.id,
      label: c.label,
      items: user.skills.filter((u) => skillById.get(u.skillId)?.category === c.id),
    }));
    const unknown = user.skills.filter((u) => !skillById.has(u.skillId));
    return [...known, { key: 'unknown', label: 'マスタにないスキル（計算には使われません）', items: unknown }].filter(
      (g) => g.items.length > 0,
    );
  }, [master, user.skills, skillById]);

  const nameOf = (skillId: string): string => skillById.get(skillId)?.name ?? skillId;

  const handleRemove = (skill: UserSkill): void => {
    if (window.confirm(`「${nameOf(skill.skillId)}」を削除しますか？`)) {
      dispatch({ type: 'skill/remove', skillId: skill.skillId });
    }
  };

  return (
    <section aria-labelledby="skills-heading" className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="skills-heading" className="text-lg font-bold text-slate-900">
          スキル（{user.skills.length} 件）
        </h2>
        <button type="button" className={primaryButton} onClick={() => setModal({ mode: 'add' })} disabled={allRegistered}>
          ＋ スキルを追加
        </button>
      </div>

      {groups.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">
          登録されたスキルはありません。「スキルを追加」から実務で使ってきた技術を登録しましょう。
        </p>
      ) : (
        <div className="mt-3 space-y-4">
          {groups.map((group) => (
            <div key={group.key}>
              <h3 className="text-sm font-bold text-slate-700">{group.label}</h3>
              <ul className="mt-1 divide-y divide-slate-100 rounded-md border border-slate-200">
                {group.items.map((s) => (
                  <li key={s.skillId} className="flex flex-col gap-1 px-3 py-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">
                        {nameOf(s.skillId)}
                        <span className="ml-2 rounded bg-teal-50 px-1.5 py-0.5 text-xs font-semibold text-teal-900">
                          Lv.{s.level}
                        </span>
                        <span className="ml-2 text-xs font-normal text-slate-600">実務 {s.years} 年</span>
                      </p>
                      {s.memo && <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{s.memo}</p>}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        className={smallButton}
                        aria-label={`${nameOf(s.skillId)}を編集`}
                        onClick={() => setModal({ mode: 'edit', skill: s })}
                      >
                        編集
                      </button>
                      <button
                        type="button"
                        className={smallDangerButton}
                        aria-label={`${nameOf(s.skillId)}を削除`}
                        onClick={() => handleRemove(s)}
                      >
                        削除
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {modal && <SkillFormModal editing={modal.mode === 'edit' ? modal.skill : null} onClose={() => setModal(null)} />}
    </section>
  );
}
