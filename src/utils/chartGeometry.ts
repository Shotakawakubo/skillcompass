// SVG チャートの座標計算（純粋関数）

export interface Point {
  x: number;
  y: number;
}

/** n 軸レーダーチャートの i 番目の軸の角度（ラジアン）。0 番目を真上に置き、時計回りに並べる */
export function radarAngle(index: number, axisCount: number): number {
  if (axisCount <= 0) return -Math.PI / 2;
  return -Math.PI / 2 + (2 * Math.PI * index) / axisCount;
}

/** 0〜max の値を 0〜1 に収める。NaN や負の値は 0、max を超える値は 1 */
export function normalizeValue(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  return Math.min(Math.max(value / max, 0), 1);
}

/** 中心 (cx, cy)・半径 radius のレーダーチャートで、i 番目の軸上の値 value の座標 */
export function radarPoint(
  value: number,
  index: number,
  axisCount: number,
  radius: number,
  center: Point,
  max = 100,
): Point {
  const r = normalizeValue(value, max) * radius;
  const angle = radarAngle(index, axisCount);
  return { x: round2(center.x + r * Math.cos(angle)), y: round2(center.y + r * Math.sin(angle)) };
}

/** 値の配列を、レーダーチャートの多角形の頂点に変換する */
export function radarPolygon(values: readonly number[], radius: number, center: Point, max = 100): Point[] {
  return values.map((v, i) => radarPoint(v, i, values.length, radius, center, max));
}

/** 頂点の配列を SVG の points 属性の文字列にする */
export function toPointsAttr(points: readonly Point[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

/** ラベルを置く位置に応じた text-anchor（左右の端は外側に、上下は中央に寄せる） */
export function labelAnchor(index: number, axisCount: number): 'start' | 'middle' | 'end' {
  const cos = Math.cos(radarAngle(index, axisCount));
  if (cos > 0.2) return 'start';
  if (cos < -0.2) return 'end';
  return 'middle';
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
