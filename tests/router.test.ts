import { describe, expect, it } from 'vitest';
import { buildHash, parseHash } from '../src/utils/router';

describe('parseHash', () => {
  it('4つのパスを解釈する', () => {
    expect(parseHash('#/').path).toBe('/');
    expect(parseHash('#/skills').path).toBe('/skills');
    expect(parseHash('#/tree').path).toBe('/tree');
    expect(parseHash('#/diagnosis').path).toBe('/diagnosis');
  });

  it('空のハッシュ・末尾スラッシュ・先頭スラッシュなしを正規化する', () => {
    expect(parseHash('').path).toBe('/');
    expect(parseHash('#').path).toBe('/');
    expect(parseHash('#/skills/').path).toBe('/skills');
    expect(parseHash('#tree').path).toBe('/tree');
  });

  it('未知のパスはダッシュボードにする', () => {
    expect(parseHash('#/unknown')).toEqual({ path: '/', query: {} });
    expect(parseHash('#/skills/extra').path).toBe('/');
  });

  it('クエリを解釈する', () => {
    expect(parseHash('#/diagnosis?d=abc-_123&x=1')).toEqual({ path: '/diagnosis', query: { d: 'abc-_123', x: '1' } });
    expect(parseHash('#/?a=%E3%81%82').query).toEqual({ a: 'あ' });
  });
});

describe('buildHash', () => {
  it('パスとクエリからハッシュを作り、parseHash と往復できる', () => {
    expect(buildHash('/skills')).toBe('#/skills');
    const hash = buildHash('/diagnosis', { d: 'a+b/c=' });
    expect(parseHash(hash)).toEqual({ path: '/diagnosis', query: { d: 'a+b/c=' } });
  });
});
