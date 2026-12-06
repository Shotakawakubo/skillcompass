import { describe, expect, it } from 'vitest';
import { calcTreeStatuses } from '../src/utils/calculator';
import { buildTreeSvg, escapeXml, treeImageTitle, wrapText } from '../src/utils/treeImage';
import { treeNodeName } from '../src/utils/treeLayout';
import { loadMaster, makeUser } from './helpers';

const master = loadMaster();

describe('escapeXml', () => {
  it('XML の特殊文字をエスケープする', () => {
    expect(escapeXml(`a<b>&"c'`)).toBe('a&lt;b&gt;&amp;&quot;c&apos;');
  });
});

describe('wrapText', () => {
  it('全角は1、半角は0.55として折り返す', () => {
    expect(wrapText('あいうえおかきくけこさしすせそ', 10, 2)).toEqual(['あいうえおかきくけこ', 'さしすせそ']);
    expect(wrapText('CCNP Enterprise', 10.5, 2)).toEqual(['CCNP Enterprise']);
  });

  it('行数を超える分は … で省略する', () => {
    const lines = wrapText('あ'.repeat(30), 10, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1]?.endsWith('…')).toBe(true);
    expect([...(lines[1] ?? '')]).toHaveLength(10);
  });

  it('空文字は空配列', () => {
    expect(wrapText('', 10, 2)).toEqual([]);
  });
});

describe('buildTreeSvg', () => {
  const user = makeUser({
    skills: [{ skillId: 'routing_switching', level: 3, years: 2, memo: '' }],
    treeOverrides: { n_ccna: 'acquired' },
  });
  const statuses = calcTreeStatuses(user, master);
  const image = buildTreeSvg(master, statuses, '山田 & <テスト> のスキルツリー');

  it('全トラック・全ノードを含み、見出しはエスケープされる', () => {
    expect(image.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(image.svg.trimEnd().endsWith('</svg>')).toBe(true);
    expect(image.svg).toContain('山田 &amp; &lt;テスト&gt; のスキルツリー');
    for (const t of master.skillTree.tracks) expect(image.svg).toContain(escapeXml(t.label));
    for (const n of master.skillTree.nodes) {
      const first = wrapText(treeNodeName(n, master), 10.5, 2)[0] ?? '';
      expect(image.svg).toContain(escapeXml(first));
    }
    expect(image.svg).not.toContain('NaN');
    expect(image.svg).not.toContain('undefined');
  });

  it('ステータスが反映される（習得済み・次に狙える）', () => {
    expect(image.svg).toContain('✓ 習得済み');
    expect(image.svg).toContain('NEXT 次に狙える');
    expect(image.svg).toContain('ロック中');
  });

  it('幅と高さが正の値', () => {
    expect(image.width).toBeGreaterThan(0);
    expect(image.height).toBeGreaterThan(image.width / 2);
    expect(image.svg).toContain(`width="${image.width}" height="${image.height}"`);
  });
});

describe('treeImageTitle', () => {
  const date = new Date(2026, 11, 6);
  it('表示名を入れる', () => {
    expect(treeImageTitle(' 山田 ', true, date)).toBe('山田 のスキルツリー（2026/12/6 時点）');
  });
  it('表示名を入れない・空のときは名前なし', () => {
    expect(treeImageTitle('山田', false, date)).toBe('スキルツリー（2026/12/6 時点）');
    expect(treeImageTitle('  ', true, date)).toBe('スキルツリー（2026/12/6 時点）');
  });
});
