import { describe, expect, it } from 'vitest';
import { labelAnchor, normalizeValue, radarAngle, radarPoint, radarPolygon, toPointsAttr } from '../src/utils/chartGeometry';

const C = { x: 100, y: 100 };

describe('radarAngle', () => {
  it('0番目は真上、時計回りに等間隔', () => {
    expect(radarAngle(0, 6)).toBeCloseTo(-Math.PI / 2);
    expect(radarAngle(3, 6)).toBeCloseTo(Math.PI / 2);
    expect(radarAngle(1, 6) - radarAngle(0, 6)).toBeCloseTo(Math.PI / 3);
  });
});

describe('normalizeValue', () => {
  it('0〜1 に収める。NaN・負の値・max 0 は 0', () => {
    expect(normalizeValue(50, 100)).toBe(0.5);
    expect(normalizeValue(150, 100)).toBe(1);
    expect(normalizeValue(-10, 100)).toBe(0);
    expect(normalizeValue(Number.NaN, 100)).toBe(0);
    expect(normalizeValue(10, 0)).toBe(0);
  });
});

describe('radarPoint / radarPolygon', () => {
  it('100 は半径の位置、0 は中心', () => {
    expect(radarPoint(100, 0, 6, 50, C)).toEqual({ x: 100, y: 50 });
    expect(radarPoint(100, 3, 6, 50, C)).toEqual({ x: 100, y: 150 });
    expect(radarPoint(0, 2, 6, 50, C)).toEqual({ x: 100, y: 100 });
  });

  it('すべて 0 でも NaN にならず中心に集まる', () => {
    const pts = radarPolygon([0, 0, 0, 0, 0, 0], 50, C);
    expect(pts).toHaveLength(6);
    for (const p of pts) expect(p).toEqual({ x: 100, y: 100 });
    expect(toPointsAttr(pts)).not.toContain('NaN');
  });

  it('points 属性の文字列', () => {
    expect(toPointsAttr([{ x: 1, y: 2 }, { x: 3.5, y: 4 }])).toBe('1,2 3.5,4');
  });
});

describe('labelAnchor', () => {
  it('上下は中央、右側は start、左側は end', () => {
    expect(labelAnchor(0, 6)).toBe('middle');
    expect(labelAnchor(1, 6)).toBe('start');
    expect(labelAnchor(3, 6)).toBe('middle');
    expect(labelAnchor(5, 6)).toBe('end');
  });
});
