// スキルツリー（全トラック）を1枚の SVG 文字列にする（純粋関数）。画像として保存するために使う

import type { MasterData, TreeNodeStatus } from '../types/skill';
import { TRACK_IDS } from '../types/skill';
import { TREE_STATUS_LABELS } from '../constants/labels';
import { TREE_NODE_HEIGHT, TREE_NODE_WIDTH, layoutTrack, treeNodeName } from './treeLayout';

const MARGIN = 24;
const TITLE_HEIGHT = 56;
const LEGEND_HEIGHT = 32;
const TRACK_TITLE_HEIGHT = 28;
const TRACK_GAP = 24;
const FONT = "'Hiragino Sans','Hiragino Kaku Gothic ProN','Yu Gothic UI','Meiryo',system-ui,sans-serif";

/** ステータスごとの見た目（画面の TREE_STATUS_STYLE と同じ考え方：色＋枠線＋記号） */
const STATUS_SVG: Record<TreeNodeStatus, { fill: string; stroke: string; width: number; dash: string; text: string; sub: string; icon: string }> = {
  acquired: { fill: '#0f766e', stroke: '#0f766e', width: 2, dash: '', text: '#ffffff', sub: '#f0fdfa', icon: '✓' },
  learning: { fill: '#ffffff', stroke: '#0f766e', width: 3, dash: '', text: '#0f172a', sub: '#115e59', icon: '◐' },
  recommended: { fill: '#fff7ed', stroke: '#c2410c', width: 2, dash: '6 4', text: '#0f172a', sub: '#9a3412', icon: 'NEXT' },
  locked: { fill: '#f1f5f9', stroke: '#cbd5e1', width: 1, dash: '', text: '#475569', sub: '#475569', icon: '' },
};

export function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c] ?? c);
}

/** 文字の幅の目安（全角=1、半角=0.55） */
function charUnits(ch: string): number {
  return /[ -ÿ｡-ﾟ]/.test(ch) ? 0.55 : 1;
}

/** 幅 maxUnits（全角文字数）で折り返し、maxLines を超える分は「…」で省略する */
export function wrapText(text: string, maxUnits: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  let units = 0;
  for (const ch of text) {
    const u = charUnits(ch);
    if (units + u > maxUnits && line !== '') {
      lines.push(line);
      line = '';
      units = 0;
    }
    line += ch;
    units += u;
  }
  if (line !== '') lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = kept[maxLines - 1] ?? '';
  kept[maxLines - 1] = `${[...last].slice(0, -1).join('')}…`;
  return kept;
}

export interface TreeImage {
  svg: string;
  width: number;
  height: number;
}

/**
 * 全トラックを縦に並べた SVG を作る。
 * title は見出し（表示名や日付を含めるかは呼び出し側で決める）。
 */
export function buildTreeSvg(master: MasterData, statuses: Record<string, TreeNodeStatus>, title: string): TreeImage {
  const layouts = TRACK_IDS.map((id) => ({ id, layout: layoutTrack(master.skillTree.nodes, id) }));
  const nodeById = new Map(master.skillTree.nodes.map((n) => [n.id, n]));
  const width = Math.max(...layouts.map((l) => l.layout.width)) + MARGIN * 2;

  const parts: string[] = [];
  let y = MARGIN;

  // 見出しと凡例
  parts.push(`<text x="${MARGIN}" y="${y + 24}" font-size="22" font-weight="700" fill="#0f172a">${escapeXml(title)}</text>`);
  y += TITLE_HEIGHT - 16;
  let lx = MARGIN;
  for (const s of ['acquired', 'learning', 'recommended', 'locked'] as const) {
    const st = STATUS_SVG[s];
    parts.push(
      `<rect x="${lx}" y="${y}" width="28" height="18" rx="4" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${st.width}"${st.dash ? ` stroke-dasharray="${st.dash}"` : ''}/>`,
      `<text x="${lx + 36}" y="${y + 14}" font-size="13" fill="#334155">${escapeXml(TREE_STATUS_LABELS[s])}</text>`,
    );
    lx += 120;
  }
  y += LEGEND_HEIGHT;

  for (const { id, layout } of layouts) {
    const track = master.skillTree.tracks.find((t) => t.id === id);
    y += TRACK_GAP / 2;
    parts.push(`<text x="${MARGIN}" y="${y + 18}" font-size="16" font-weight="700" fill="#0f172a">${escapeXml(track?.label ?? id)}</text>`);
    y += TRACK_TITLE_HEIGHT;
    const ox = MARGIN;
    const oy = y;
    parts.push(`<g transform="translate(${ox} ${oy})">`);
    parts.push(`<rect x="0" y="0" width="${layout.width}" height="${layout.height}" rx="8" fill="#ffffff" stroke="#e2e8f0"/>`);
    for (const e of layout.edges) {
      const done = statuses[e.from] === 'acquired';
      parts.push(
        `<path d="${e.path}" fill="none" stroke="${done ? '#0f766e' : '#64748b'}" stroke-width="1.5"${done ? '' : ' stroke-dasharray="4 3"'} marker-end="url(#${done ? 'arrow-done' : 'arrow'})"/>`,
      );
    }
    for (const { node, x, y: ny, crossTrackPrerequisites } of layout.nodes) {
      const status = statuses[node.id] ?? 'locked';
      const st = STATUS_SVG[status];
      const name = treeNodeName(node, master);
      parts.push(
        `<rect x="${x}" y="${ny}" width="${TREE_NODE_WIDTH}" height="${TREE_NODE_HEIGHT}" rx="8" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${st.width}"${st.dash ? ` stroke-dasharray="${st.dash}"` : ''}/>`,
      );
      wrapText(name, 10.5, 2).forEach((line, i) => {
        parts.push(`<text x="${x + 9}" y="${ny + 19 + i * 16}" font-size="12" font-weight="700" fill="${st.text}">${escapeXml(line)}</text>`);
      });
      parts.push(
        `<text x="${x + 9}" y="${ny + TREE_NODE_HEIGHT - 9}" font-size="11" font-weight="700" fill="${st.sub}">${escapeXml(`${st.icon ? `${st.icon} ` : ''}${TREE_STATUS_LABELS[status]}`)}</text>`,
        `<text x="${x + TREE_NODE_WIDTH - 9}" y="${ny + TREE_NODE_HEIGHT - 9}" font-size="11" text-anchor="end" fill="${st.sub}">${node.kind === 'skill' ? 'スキル' : '資格'}</text>`,
      );
      if (crossTrackPrerequisites.length > 0) {
        const names = crossTrackPrerequisites.map((p) => {
          const n = nodeById.get(p);
          return n ? treeNodeName(n, master) : p;
        });
        parts.push(
          `<g><title>${escapeXml(`他トラックの前提: ${names.join('、')}`)}</title><rect x="${x + TREE_NODE_WIDTH - 50}" y="${ny - 9}" width="44" height="16" rx="8" fill="#ffffff" stroke="#94a3b8"/>`,
          `<text x="${x + TREE_NODE_WIDTH - 28}" y="${ny + 3}" font-size="10" font-weight="700" text-anchor="middle" fill="#334155">↗ 他${crossTrackPrerequisites.length}</text></g>`,
        );
      }
    }
    parts.push('</g>');
    y += layout.height + TRACK_GAP / 2;
  }

  const height = y + MARGIN;
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${escapeXml(FONT)}">`,
    '<defs>',
    '<marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#64748b"/></marker>',
    '<marker id="arrow-done" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#0f766e"/></marker>',
    '</defs>',
    `<rect width="${width}" height="${height}" fill="#f8fafc"/>`,
    ...parts,
    '</svg>',
  ].join('\n');
  return { svg, width, height };
}

/** ツリー画像の見出し（表示名は入れるかどうかを選べる） */
export function treeImageTitle(displayName: string, includeName: boolean, date: Date): string {
  const name = includeName ? displayName.trim() : '';
  return `${name ? `${name} の` : ''}スキルツリー（${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()} 時点）`;
}
