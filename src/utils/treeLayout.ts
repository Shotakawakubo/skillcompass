// スキルツリーの配置と参照の計算（純粋関数）

import type { MasterData, Role, SkillTreeNode, TrackId } from '../types/skill';

/** ノード1個の幅・高さと間隔（px） */
export const TREE_NODE_WIDTH = 144;
export const TREE_NODE_HEIGHT = 68;
export const TREE_GAP_X = 44;
export const TREE_GAP_Y = 20;
/** 上端の余白（他トラック前提のバッジを置く分） */
export const TREE_PADDING = 10;

export interface PlacedNode {
  node: SkillTreeNode;
  x: number;
  y: number;
  /** 他トラックにある前提ノードのID */
  crossTrackPrerequisites: string[];
}

export interface TreeEdge {
  from: string;
  to: string;
  /** SVG の path の d 属性 */
  path: string;
}

export interface TrackLayout {
  nodes: PlacedNode[];
  edges: TreeEdge[];
  width: number;
  height: number;
}

/** 論理座標 (col, row) からノード左上のピクセル座標 */
export function nodePosition(col: number, row: number): { x: number; y: number } {
  return {
    x: TREE_PADDING + col * (TREE_NODE_WIDTH + TREE_GAP_X),
    y: TREE_PADDING + row * (TREE_NODE_HEIGHT + TREE_GAP_Y),
  };
}

/** 前提ノードの右端中央から、対象ノードの左端中央へ結ぶ曲線 */
export function edgePath(from: { x: number; y: number }, to: { x: number; y: number }): string {
  const x1 = from.x + TREE_NODE_WIDTH;
  const y1 = from.y + TREE_NODE_HEIGHT / 2;
  const x2 = to.x;
  const y2 = to.y + TREE_NODE_HEIGHT / 2;
  if (x2 <= x1) {
    // 同じ列や逆向きの前提は、下側を回り込む
    const below = Math.max(from.y, to.y) + TREE_NODE_HEIGHT + TREE_GAP_Y / 2;
    return `M${from.x + TREE_NODE_WIDTH / 2},${from.y + TREE_NODE_HEIGHT} C${from.x + TREE_NODE_WIDTH / 2},${below} ${to.x + TREE_NODE_WIDTH / 2},${below} ${to.x + TREE_NODE_WIDTH / 2},${to.y + TREE_NODE_HEIGHT}`;
  }
  const mid = (x1 + x2) / 2;
  return `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`;
}

/** 1トラック分のノード配置と、トラック内の前提関係の線 */
export function layoutTrack(nodes: readonly SkillTreeNode[], trackId: TrackId): TrackLayout {
  const inTrack = nodes.filter((n) => n.track === trackId);
  const ids = new Set(inTrack.map((n) => n.id));
  const placed: PlacedNode[] = inTrack.map((node) => ({
    node,
    ...nodePosition(node.position.col, node.position.row),
    crossTrackPrerequisites: node.prerequisites.filter((p) => !ids.has(p)),
  }));
  const byId = new Map(placed.map((p) => [p.node.id, p]));

  const edges: TreeEdge[] = [];
  for (const target of placed) {
    for (const pre of target.node.prerequisites) {
      const from = byId.get(pre);
      if (from) edges.push({ from: pre, to: target.node.id, path: edgePath(from, target) });
    }
  }

  const maxCol = Math.max(0, ...inTrack.map((n) => n.position.col));
  const maxRow = Math.max(0, ...inTrack.map((n) => n.position.row));
  const corner = nodePosition(maxCol, maxRow);
  return {
    nodes: placed,
    edges,
    width: corner.x + TREE_NODE_WIDTH + TREE_PADDING,
    height: corner.y + TREE_NODE_HEIGHT + TREE_PADDING,
  };
}

/** ノードの表示名（スキル名・資格名。マスタにない場合はID） */
export function treeNodeName(node: SkillTreeNode, master: MasterData): string {
  if (node.kind === 'skill') return master.skills.skills.find((s) => s.id === node.refId)?.name ?? node.refId;
  return master.certifications.certifications.find((c) => c.id === node.refId)?.name ?? node.refId;
}

/** このノードをキースキル・キー資格に含む職種 */
export function relatedRoles(node: SkillTreeNode, master: MasterData): Role[] {
  return master.roles.roles.filter((r) =>
    node.kind === 'skill' ? r.keySkills.includes(node.refId) : r.keyCertifications.includes(node.refId),
  );
}

/** このノードを前提にしているノード（解放先） */
export function dependentNodes(nodeId: string, nodes: readonly SkillTreeNode[]): SkillTreeNode[] {
  return nodes.filter((n) => n.prerequisites.includes(nodeId));
}
