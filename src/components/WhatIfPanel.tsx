// What-If シミュレーション（資格・スキルを追加したら？）。保存データは変更しない

import { useMemo, useState } from 'react';
import type { DiagnosisDiff, DiagnosisResult, MasterData, UserData } from '../types/skill';
import { CATEGORY_IDS } from '../types/skill';
import type { WhatIfCandidate } from '../utils/whatIf';
import { WHATIF_SKILL_LEVEL, WHATIF_SKILL_YEARS, buildWhatIfCandidates } from '../utils/whatIf';
import { primaryButton, secondaryButton } from './buttonStyles';

/** 最初に表示する候補の数（「すべて表示」で全件） */
const INITIAL_VISIBLE = 6;

interface Props {
  user: UserData;
  master: MasterData;
  before: DiagnosisResult;
  after: DiagnosisResult | null;
  diff: DiagnosisDiff | null;
  certIds: ReadonlySet<string>;
  skillIds: ReadonlySet<string>;
  onToggleCert: (id: string) => void;
  onToggleSkill: (id: string) => void;
  onReset: () => void;
  /** 台帳に反映する（閲覧モードでは渡さない） */
  onApply?: () => void;
}

function signed(n: number, unit = ''): string {
  if (n > 0) return `+${n}${unit}`;
  if (n < 0) return `−${Math.abs(n)}${unit}`;
  return `±0${unit}`;
}

function CandidateList({
  legend,
  name,
  items,
  checked,
  onToggle,
}: {
  legend: string;
  name: string;
  items: WhatIfCandidate[];
  checked: ReadonlySet<string>;
  onToggle: (id: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  // チェック済みのものは折りたたんでも表示したままにする
  const visible = showAll ? items : items.filter((c, i) => i < INITIAL_VISIBLE || checked.has(c.id));
  return (
    <fieldset className="mt-3">
      <legend className="text-sm font-bold text-slate-900">{legend}</legend>
      {items.length === 0 ? (
        <p className="mt-1 text-sm text-slate-600">候補はありません</p>
      ) : (
        <ul className="mt-1 space-y-0.5">
          {visible.map((c) => (
            <li key={c.id}>
              <label className="flex cursor-pointer items-start gap-2 rounded px-1 py-1 text-sm hover:bg-slate-50">
                <input
                  type="checkbox"
                  name={name}
                  value={c.id}
                  checked={checked.has(c.id)}
                  onChange={() => onToggle(c.id)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-teal-700"
                />
                <span className="min-w-0">
                  <span className="text-slate-900">{c.name}</span>
                  {c.priority && (
                    <span className="ml-1 rounded bg-orange-50 px-1 text-[11px] font-semibold text-orange-800">上位職種のキー</span>
                  )}
                  {c.note && <span className="ml-1 text-xs text-slate-600">（{c.note}）</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {items.length > INITIAL_VISIBLE && (
        <button type="button" className="mt-1 text-sm text-teal-800 underline" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
          {showAll ? '候補を絞る' : `すべて表示（${items.length} 件）`}
        </button>
      )}
    </fieldset>
  );
}

export function WhatIfPanel(props: Props) {
  const { user, master, before, after, diff, certIds, skillIds, onToggleCert, onToggleSkill, onReset, onApply } = props;
  const candidates = useMemo(() => buildWhatIfCandidates(user, master, before), [user, master, before]);
  const active = certIds.size + skillIds.size > 0;
  const roleName = (id: string | null) => master.roles.roles.find((r) => r.id === id)?.name ?? '—';
  const categoryLabel = (id: (typeof CATEGORY_IDS)[number]) => master.skills.categories.find((c) => c.id === id)?.shortLabel ?? id;

  const movedRoles = diff ? diff.roles.filter((r) => r.rankDelta !== 0).sort((a, b) => a.afterRank - b.afterRank) : [];
  const changedCategories = diff ? CATEGORY_IDS.filter((id) => diff.categoryDelta[id] !== 0) : [];

  return (
    <section aria-labelledby="whatif-heading" className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 id="whatif-heading" className="text-lg font-bold text-slate-900">
        What-If シミュレーション
      </h2>
      <p className="mt-1 text-xs text-slate-600">
        チェックすると、資格は取得済み、スキルは Lv.{WHATIF_SKILL_LEVEL}・{WHATIF_SKILL_YEARS}年として再計算します。保存データは変わりません。
      </p>

      {/* 変化のまとめ */}
      <div aria-live="polite" className="mt-3 rounded-md bg-slate-50 p-3 text-sm">
        {!active || !diff || !after ? (
          <p className="text-slate-600">資格やスキルをチェックすると、ここに変化が表示されます。</p>
        ) : (
          <div className="space-y-2">
            <p>
              <span className="text-slate-700">ベストマッチの想定年収（推定）: </span>
              <strong className={`tabular-nums ${diff.bestSalaryDelta.max > 0 ? 'text-teal-800' : 'text-slate-900'}`}>
                {signed(diff.bestSalaryDelta.min)}〜{signed(diff.bestSalaryDelta.max)} 万円
              </strong>
              {after.best && (
                <span className="block text-xs text-slate-600">
                  {after.best.salary.min}〜{after.best.salary.max} 万円（{after.best.roleName}）
                </span>
              )}
            </p>
            {diff.bestChanged && (
              <p className="text-slate-800">
                ベストマッチが <strong>{roleName(diff.beforeBestId)}</strong> → <strong>{roleName(diff.afterBestId)}</strong> に変わります
              </p>
            )}
            <div>
              <p className="text-slate-700">順位の変動</p>
              {movedRoles.length === 0 ? (
                <p className="text-xs text-slate-600">順位の変動はありません</p>
              ) : (
                <ul className="mt-0.5 space-y-0.5">
                  {movedRoles.map((r) => (
                    <li key={r.roleId} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-800">{roleName(r.roleId)}</span>
                      <span className={`font-semibold tabular-nums ${r.rankDelta > 0 ? 'text-teal-800' : 'text-red-700'}`}>
                        {r.beforeRank}位 → {r.afterRank}位 {r.rankDelta > 0 ? `↑${r.rankDelta}` : `↓${Math.abs(r.rankDelta)}`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="text-slate-700">領域スコアの変化</p>
              {changedCategories.length === 0 ? (
                <p className="text-xs text-slate-600">変化はありません</p>
              ) : (
                <ul className="mt-0.5 flex flex-wrap gap-1">
                  {changedCategories.map((id) => (
                    <li key={id} className="rounded bg-white px-1.5 py-0.5 text-xs text-slate-800 ring-1 ring-slate-200">
                      {categoryLabel(id)}{' '}
                      <span className="font-semibold tabular-nums">
                        {before.categoryScores[id]}→{after.categoryScores[id]}（{signed(diff.categoryDelta[id])}）
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      <CandidateList legend="資格を取得したら" name="whatif-cert" items={candidates.certifications} checked={certIds} onToggle={onToggleCert} />
      <CandidateList legend="スキルを伸ばしたら" name="whatif-skill" items={candidates.skills} checked={skillIds} onToggle={onToggleSkill} />

      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-3">
        {onApply && (
          <button type="button" className={primaryButton} disabled={!active} onClick={onApply}>
            この内容を台帳に反映
          </button>
        )}
        <button type="button" className={secondaryButton} disabled={!active} onClick={onReset}>
          チェックをすべて外す
        </button>
      </div>
    </section>
  );
}
