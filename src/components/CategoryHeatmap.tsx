// 領域別の経験ヒートマップ（6領域の横棒グラフ。領域スコア／実務年数の合計を切り替え）

import { useMemo, useState } from 'react';
import { CATEGORY_IDS } from '../types/skill';
import { useMasterData } from '../state/MasterDataContext';
import { useUserData } from '../state/UserDataContext';
import { calcCategoryScores, calcCategoryYears } from '../utils/calculator';

type Mode = 'score' | 'years';

/** 実務年数モードの目盛りの最小値（年）。少ない年数でも棒が伸びすぎないようにする */
const MIN_YEARS_SCALE = 10;

/** 値の割合（0〜1）に応じた棒の濃さ。色だけに頼らず数値も併記する */
function barColor(ratio: number): string {
  if (ratio >= 0.75) return 'bg-teal-800';
  if (ratio >= 0.5) return 'bg-teal-600';
  if (ratio >= 0.25) return 'bg-teal-500';
  return 'bg-teal-300';
}

export function CategoryHeatmap() {
  const master = useMasterData();
  const { user } = useUserData();
  const [mode, setMode] = useState<Mode>('score');

  const scores = useMemo(() => calcCategoryScores(user, master), [user, master]);
  const years = useMemo(() => calcCategoryYears(user, master), [user, master]);

  const values = mode === 'score' ? scores : years;
  const max = mode === 'score' ? 100 : Math.max(MIN_YEARS_SCALE, ...CATEGORY_IDS.map((id) => years[id]));
  const categoryOf = (id: (typeof CATEGORY_IDS)[number]) => master.skills.categories.find((c) => c.id === id);

  return (
    <section aria-labelledby="heatmap-heading" className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="heatmap-heading" className="text-lg font-bold text-slate-900">
          領域別の経験
        </h2>
        <div role="group" aria-label="表示する値" className="flex rounded-md border border-slate-300 p-0.5 text-sm">
          {(
            [
              ['score', '領域スコア'],
              ['years', '実務年数の合計'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className={`rounded px-3 py-1 ${
                mode === value ? 'bg-teal-700 font-semibold text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-slate-600">
        {mode === 'score'
          ? '領域スコアは熟練度・実務年数・取得済み資格から計算した0〜100の値です。'
          : '登録したスキルの実務年数を領域ごとに合計した値です（重複期間も足し合わせます）。'}
      </p>

      <ul className="mt-4 space-y-2">
        {CATEGORY_IDS.map((id) => {
          const value = values[id];
          const ratio = max > 0 ? Math.min(value / max, 1) : 0;
          const category = categoryOf(id);
          const label = category?.label ?? id;
          return (
            <li key={id} className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-2 text-sm sm:grid-cols-[11rem_1fr_4rem]">
              <span className="truncate text-slate-800" title={label}>
                <span className="sm:hidden" aria-hidden="true">
                  {category?.shortLabel ?? id}
                </span>
                <span className="sr-only sm:not-sr-only">{label}</span>
              </span>
              <span className="h-4 overflow-hidden rounded bg-slate-100" aria-hidden="true">
                <span className={`block h-full rounded ${barColor(ratio)}`} style={{ width: `${ratio * 100}%` }} />
              </span>
              <span className="text-right font-semibold tabular-nums text-slate-900">
                {mode === 'score' ? value : `${value}年`}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
