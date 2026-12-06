// スキルツリー1トラック分の表示。前提関係の線は SVG、ノードはキーボードで選べるボタンで描く

import type { TreeNodeStatus } from '../types/skill';
import { TREE_STATUS_LABELS } from '../constants/labels';
import type { TrackLayout } from '../utils/treeLayout';
import { TREE_NODE_HEIGHT, TREE_NODE_WIDTH } from '../utils/treeLayout';

/** ステータスごとの見た目（色に加えて枠線の種類とアイコンで区別する） */
export const TREE_STATUS_STYLE: Record<TreeNodeStatus, { box: string; icon: string; tag: string }> = {
  acquired: {
    box: 'border-2 border-teal-700 bg-teal-700 text-white',
    icon: '✓',
    tag: 'text-teal-50',
  },
  learning: {
    box: 'border-[3px] border-teal-700 bg-white text-slate-900',
    icon: '◐',
    tag: 'text-teal-800',
  },
  recommended: {
    box: 'border-2 border-dashed border-orange-700 bg-orange-50 text-slate-900',
    icon: 'NEXT',
    tag: 'text-orange-800',
  },
  locked: {
    box: 'border border-slate-300 bg-slate-100 text-slate-600',
    icon: '',
    tag: 'text-slate-600',
  },
};

export function LockIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" width="11" height="11" className={className} aria-hidden="true">
      <rect x="2" y="5.5" width="8" height="5.5" rx="1" fill="currentColor" />
      <path d="M3.8 5.5V4a2.2 2.2 0 0 1 4.4 0v1.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

/** ステータスのアイコン（ロックは図形、ほかは文字） */
export function StatusIcon({ status }: { status: TreeNodeStatus }) {
  if (status === 'locked') return <LockIcon />;
  return <span aria-hidden="true">{TREE_STATUS_STYLE[status].icon}</span>;
}

interface Props {
  layout: TrackLayout;
  statuses: Record<string, TreeNodeStatus>;
  nameOf: (nodeId: string) => string;
  /** 他トラックのノードの所属トラック名 */
  trackLabelOf: (nodeId: string) => string;
  selectedId: string | null;
  onSelect: (nodeId: string) => void;
  /** 手動でステータスを設定しているノード */
  overridden: ReadonlySet<string>;
}

export function SkillTreeSvg({ layout, statuses, nameOf, trackLabelOf, selectedId, onSelect, overridden }: Props) {
  return (
    <div className="relative" style={{ width: layout.width, height: layout.height }}>
      <svg
        width={layout.width}
        height={layout.height}
        className="absolute inset-0"
        aria-hidden="true"
      >
        <defs>
          <marker id="tree-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#64748b" />
          </marker>
          <marker id="tree-arrow-done" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#0f766e" />
          </marker>
        </defs>
        {layout.edges.map((e) => {
          const done = statuses[e.from] === 'acquired';
          const related = selectedId !== null && (e.from === selectedId || e.to === selectedId);
          return (
            <path
              key={`${e.from}->${e.to}`}
              d={e.path}
              fill="none"
              stroke={done ? '#0f766e' : '#64748b'}
              strokeWidth={related ? 3 : 1.5}
              strokeDasharray={done ? undefined : '4 3'}
              markerEnd={done ? 'url(#tree-arrow-done)' : 'url(#tree-arrow)'}
            />
          );
        })}
      </svg>

      <ul className="contents">
        {layout.nodes.map(({ node, x, y, crossTrackPrerequisites }) => {
          const status = statuses[node.id] ?? 'locked';
          const style = TREE_STATUS_STYLE[status];
          const name = nameOf(node.id);
          const selected = selectedId === node.id;
          const crossNames = crossTrackPrerequisites.map((id) => `${trackLabelOf(id)}「${nameOf(id)}」`);
          return (
            <li key={node.id} className="absolute" style={{ left: x, top: y, width: TREE_NODE_WIDTH, height: TREE_NODE_HEIGHT }}>
              <button
                type="button"
                data-node={node.id}
                aria-pressed={selected}
                aria-label={`${name}（${node.kind === 'skill' ? 'スキル' : '資格'}・${TREE_STATUS_LABELS[status]}${
                  overridden.has(node.id) ? '・手動設定' : ''
                }）${crossNames.length > 0 ? `。他トラックの前提: ${crossNames.join('、')}` : ''}`}
                onClick={() => onSelect(node.id)}
                className={`flex h-full w-full flex-col justify-between rounded-lg px-2 py-1.5 text-left shadow-sm transition-shadow hover:shadow-md focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                  style.box
                } ${selected ? 'ring-4 ring-slate-900/70 ring-offset-1' : ''}`}
              >
                <span className="line-clamp-2 text-xs leading-snug font-semibold">{name}</span>
                <span className={`flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold ${style.tag}`}>
                  <StatusIcon status={status} />
                  {TREE_STATUS_LABELS[status]}
                  {overridden.has(node.id) ? (
                    <span className="font-normal">・手動</span>
                  ) : (
                    <span className="ml-auto font-normal opacity-90">{node.kind === 'skill' ? 'スキル' : '資格'}</span>
                  )}
                </span>
              </button>
              {crossTrackPrerequisites.length > 0 && (
                <span
                  className="pointer-events-none absolute -top-2.5 right-1 rounded-full border border-slate-400 bg-white px-1.5 text-[10px] leading-4 font-semibold text-slate-700"
                  aria-hidden="true"
                  title={`他トラックの前提: ${crossNames.join('、')}`}
                >
                  ↗ 他{crossTrackPrerequisites.length}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
