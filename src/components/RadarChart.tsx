// 6軸レーダーチャート（自作SVG）。自分の領域スコアを塗りつぶし、目標職種の基準値を破線で重ねる

import { useState } from 'react';
import type { CategoryScores, SkillCategory } from '../types/skill';
import { CATEGORY_IDS } from '../types/skill';
import { labelAnchor, radarPoint, radarPolygon, toPointsAttr } from '../utils/chartGeometry';

/** 自分のスコアの色（検証済み: 目標色との色覚多様性での差 ΔE 13.7） */
export const SELF_COLOR = '#0d9488';
/** 目標職種の基準値の色（破線と併用し、色だけに頼らない） */
export const TARGET_COLOR = '#c2410c';

const SIZE = 360;
const CENTER = { x: SIZE / 2, y: SIZE / 2 };
const RADIUS = 120;
const LABEL_OFFSET = 18;
const RINGS = [25, 50, 75, 100] as const;

/** 基準値 0 は「評価しない領域」 */
function requirementText(value: number): string {
  return value > 0 ? String(value) : '対象外';
}

interface Props {
  categories: readonly SkillCategory[];
  scores: CategoryScores;
  /** 目標職種の基準値（なければ重ねない） */
  target?: { name: string; requirements: CategoryScores } | null;
}

export function RadarChart({ categories, scores, target }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const n = CATEGORY_IDS.length;
  const labelOf = (id: (typeof CATEGORY_IDS)[number]) => categories.find((c) => c.id === id);

  const selfValues = CATEGORY_IDS.map((id) => scores[id]);
  const selfPoints = radarPolygon(selfValues, RADIUS, CENTER);
  const targetPoints = target ? radarPolygon(CATEGORY_IDS.map((id) => target.requirements[id]), RADIUS, CENTER) : null;

  const summary = CATEGORY_IDS.map((id) => {
    const name = labelOf(id)?.label ?? id;
    return target ? `${name} ${scores[id]}（基準 ${requirementText(target.requirements[id])}）` : `${name} ${scores[id]}`;
  }).join('、');
  const ariaLabel = `領域スコアのレーダーチャート。${summary}`;

  const activeId = active === null ? null : CATEGORY_IDS[active];
  const activePoint = active === null ? null : radarPoint(100, active, n, RADIUS + LABEL_OFFSET + 6, CENTER);

  return (
    <figure className="m-0">
      <div className="relative mx-auto w-full max-w-sm">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={ariaLabel} className="block h-auto w-full overflow-visible">
          {/* 目盛りの同心多角形 */}
          {RINGS.map((ring) => (
            <polygon
              key={ring}
              points={toPointsAttr(radarPolygon(Array<number>(n).fill(ring), RADIUS, CENTER))}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth={1}
            />
          ))}
          {/* 軸線 */}
          {CATEGORY_IDS.map((id, i) => {
            const end = radarPoint(100, i, n, RADIUS, CENTER);
            return (
              <line
                key={id}
                x1={CENTER.x}
                y1={CENTER.y}
                x2={end.x}
                y2={end.y}
                stroke={active === i ? '#64748b' : '#e2e8f0'}
                strokeWidth={1}
              />
            );
          })}
          {/* 目盛りの数値（真上の軸に沿って） */}
          {RINGS.map((ring) => {
            const p = radarPoint(ring, 0, n, RADIUS, CENTER);
            return (
              <text key={ring} x={p.x + 4} y={p.y + 3} fontSize={9} fill="#64748b" aria-hidden="true">
                {ring}
              </text>
            );
          })}

          {/* 自分のスコア */}
          <polygon
            points={toPointsAttr(selfPoints)}
            fill={SELF_COLOR}
            fillOpacity={0.22}
            stroke={SELF_COLOR}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          {/* 目標職種の基準値（破線） */}
          {targetPoints && (
            <polygon
              points={toPointsAttr(targetPoints)}
              fill="none"
              stroke={TARGET_COLOR}
              strokeWidth={2}
              strokeDasharray="6 4"
              strokeLinejoin="round"
            />
          )}
          {/* 頂点のマーカー（白いリングで重なりを見分ける） */}
          {selfPoints.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={active === i ? 5 : 4} fill={SELF_COLOR} stroke="#ffffff" strokeWidth={2} />
          ))}

          {/* 軸ラベル */}
          {CATEGORY_IDS.map((id, i) => {
            const p = radarPoint(100, i, n, RADIUS + LABEL_OFFSET, CENTER);
            const anchor = labelAnchor(i, n);
            return (
              <text
                key={id}
                x={p.x}
                y={p.y}
                textAnchor={anchor}
                dominantBaseline="middle"
                fontSize={13}
                fontWeight={active === i ? 700 : 500}
                fill="#1e293b"
                aria-hidden="true"
              >
                {labelOf(id)?.shortLabel ?? id}
              </text>
            );
          })}

          {/* ホバー用の当たり判定（軸ごとの扇形） */}
          {CATEGORY_IDS.map((id, i) => {
            const half = Math.PI / n;
            const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
            const r = RADIUS + LABEL_OFFSET + 30;
            const p1 = { x: CENTER.x + r * Math.cos(a - half), y: CENTER.y + r * Math.sin(a - half) };
            const p2 = { x: CENTER.x + r * Math.cos(a + half), y: CENTER.y + r * Math.sin(a + half) };
            return (
              <path
                key={id}
                d={`M${CENTER.x},${CENTER.y} L${p1.x},${p1.y} A${r},${r} 0 0 1 ${p2.x},${p2.y} Z`}
                fill="transparent"
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive((cur) => (cur === i ? null : cur))}
                data-axis={id}
              />
            );
          })}
        </svg>

        {activeId && activePoint && (
          <div
            role="status"
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs shadow-md"
            style={{ left: `${(activePoint.x / SIZE) * 100}%`, top: `${(activePoint.y / SIZE) * 100}%` }}
          >
            <p className="font-bold text-slate-900">{labelOf(activeId)?.label ?? activeId}</p>
            <p className="mt-1 flex items-center gap-1.5 text-slate-700">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: SELF_COLOR }} aria-hidden="true" />
              自分 <span className="font-semibold tabular-nums text-slate-900">{scores[activeId]}</span>
            </p>
            {target && (
              <p className="flex items-center gap-1.5 text-slate-700">
                <span className="inline-block w-2.5 border-t-2 border-dashed" style={{ borderColor: TARGET_COLOR }} aria-hidden="true" />
                基準 <span className="font-semibold tabular-nums text-slate-900">{requirementText(target.requirements[activeId])}</span>
              </p>
            )}
          </div>
        )}
      </div>

      {/* 凡例 */}
      <figcaption className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-slate-700">
        <span className="flex items-center gap-1.5">
          <svg width="18" height="10" aria-hidden="true">
            <rect x="1" y="1" width="16" height="8" rx="2" fill={SELF_COLOR} fillOpacity={0.22} stroke={SELF_COLOR} strokeWidth={2} />
          </svg>
          自分の領域スコア
        </span>
        {target && (
          <span className="flex items-center gap-1.5">
            <svg width="22" height="10" aria-hidden="true">
              <line x1="1" y1="5" x2="21" y2="5" stroke={TARGET_COLOR} strokeWidth={2} strokeDasharray="6 4" />
            </svg>
            {target.name} の基準値
          </span>
        )}
      </figcaption>

      {/* 数値を表でも読めるようにする */}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-teal-800 hover:underline">数値を表で見る</summary>
        <table className="mt-2 w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-600">
              <th scope="col" className="py-1 font-medium">領域</th>
              <th scope="col" className="py-1 text-right font-medium">自分</th>
              {target && <th scope="col" className="py-1 text-right font-medium">基準値</th>}
            </tr>
          </thead>
          <tbody>
            {CATEGORY_IDS.map((id) => (
              <tr key={id} className="border-b border-slate-100">
                <th scope="row" className="py-1 font-normal text-slate-800">{labelOf(id)?.label ?? id}</th>
                <td className="py-1 text-right tabular-nums text-slate-900">{scores[id]}</td>
                {target && <td className="py-1 text-right tabular-nums text-slate-900">{requirementText(target.requirements[id])}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
