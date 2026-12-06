import { describe, expect, it } from 'vitest';
import { TRACK_IDS } from '../src/types/skill';
import type { SkillTreeNode } from '../src/types/skill';
import {
  TREE_GAP_X,
  TREE_NODE_HEIGHT,
  TREE_NODE_WIDTH,
  TREE_PADDING,
  dependentNodes,
  edgePath,
  layoutTrack,
  nodePosition,
  relatedRoles,
  treeNodeName,
} from '../src/utils/treeLayout';
import { loadMaster } from './helpers';

const master = loadMaster();

function node(id: string, col: number, row: number, prerequisites: string[] = [], track: SkillTreeNode['track'] = 'network'): SkillTreeNode {
  return { id, track, kind: 'skill', refId: id, requiredLevel: 2, prerequisites, position: { col, row } };
}

describe('nodePosition / edgePath', () => {
  it('列と行から左上の座標を計算する', () => {
    expect(nodePosition(0, 0)).toEqual({ x: TREE_PADDING, y: TREE_PADDING });
    expect(nodePosition(2, 1).x).toBe(TREE_PADDING + 2 * (TREE_NODE_WIDTH + TREE_GAP_X));
  });

  it('左のノードの右端から右のノードの左端へ結ぶ', () => {
    const from = nodePosition(0, 0);
    const to = nodePosition(1, 2);
    const d = edgePath(from, to);
    expect(d.startsWith(`M${from.x + TREE_NODE_WIDTH},${from.y + TREE_NODE_HEIGHT / 2}`)).toBe(true);
    expect(d.endsWith(`${to.x},${to.y + TREE_NODE_HEIGHT / 2}`)).toBe(true);
  });

  it('同じ列の前提は下側を回り込み、NaN を含まない', () => {
    const d = edgePath(nodePosition(1, 0), nodePosition(1, 1));
    expect(d).not.toContain('NaN');
    expect(d.startsWith('M')).toBe(true);
  });
});

describe('layoutTrack', () => {
  it('トラック内の前提は線にし、他トラックの前提はバッジ用に分ける', () => {
    const nodes = [node('a', 0, 0), node('b', 1, 0, ['a', 'x']), node('x', 0, 0, [], 'cloud')];
    const layout = layoutTrack(nodes, 'network');
    expect(layout.nodes.map((n) => n.node.id)).toEqual(['a', 'b']);
    expect(layout.edges.map((e) => `${e.from}->${e.to}`)).toEqual(['a->b']);
    expect(layout.nodes.find((n) => n.node.id === 'b')?.crossTrackPrerequisites).toEqual(['x']);
    expect(layout.width).toBe(nodePosition(1, 0).x + TREE_NODE_WIDTH + TREE_PADDING);
    expect(layout.height).toBe(TREE_PADDING * 2 + TREE_NODE_HEIGHT);
  });

  it('実際のマスタで、全トラックのノードが重ならない', () => {
    for (const track of TRACK_IDS) {
      const layout = layoutTrack(master.skillTree.nodes, track);
      expect(layout.nodes.length).toBeGreaterThan(0);
      const keys = layout.nodes.map((n) => `${n.x},${n.y}`);
      expect(new Set(keys).size).toBe(keys.length);
      for (const n of layout.nodes) {
        expect(n.x + TREE_NODE_WIDTH).toBeLessThanOrEqual(layout.width);
        expect(n.y + TREE_NODE_HEIGHT).toBeLessThanOrEqual(layout.height);
      }
    }
  });
});

describe('treeNodeName / relatedRoles / dependentNodes', () => {
  it('スキル・資格の名前を返し、マスタにないIDはそのまま', () => {
    const ccna = master.skillTree.nodes.find((n) => n.id === 'n_ccna');
    expect(ccna && treeNodeName(ccna, master)).toBe(master.certifications.certifications.find((c) => c.id === 'ccna')?.name);
    expect(treeNodeName(node('zzz', 0, 0), master)).toBe('zzz');
  });

  it('キースキル・キー資格として含む職種を返す', () => {
    const aws = master.skillTree.nodes.find((n) => n.id === 'k_aws');
    if (!aws) throw new Error('k_aws がない');
    const roles = relatedRoles(aws, master);
    expect(roles.length).toBeGreaterThan(0);
    for (const r of roles) expect(r.keySkills).toContain('aws');
  });

  it('前提にしているノードを返す', () => {
    expect(dependentNodes('n_ccna', master.skillTree.nodes).map((n) => n.id).sort()).toEqual(['n_ccnp', 'n_firewall', 'n_lb']);
  });
});
