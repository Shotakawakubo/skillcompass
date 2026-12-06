import { describe, expect, it } from 'vitest';
import {
  MAX_MEMO_LENGTH,
  MAX_TITLE_LENGTH,
  parseYears,
  validateCertificationForm,
  validateDisplayName,
  validateMilestoneForm,
  validateSkillForm,
} from '../src/utils/formValidation';

describe('parseYears', () => {
  it('0〜60 の数値を小数第1位に丸めて受け付ける', () => {
    expect(parseYears('3')).toEqual({ ok: true, value: 3 });
    expect(parseYears(' 2.5 ')).toEqual({ ok: true, value: 2.5 });
    expect(parseYears('1.26')).toEqual({ ok: true, value: 1.3 });
    expect(parseYears('0')).toEqual({ ok: true, value: 0 });
    expect(parseYears('60')).toEqual({ ok: true, value: 60 });
  });

  it('全角数字も受け付ける', () => {
    expect(parseYears('１２．５')).toEqual({ ok: true, value: 12.5 });
  });

  it('空・負数・文字・範囲外はエラー', () => {
    for (const text of ['', '  ', '-1', 'abc', '1e3', '3年', '.5', '61']) {
      expect(parseYears(text).ok, text).toBe(false);
    }
  });
});

describe('validateDisplayName', () => {
  it('上限文字数を超えるとエラー', () => {
    expect(validateDisplayName('山田')).toBeNull();
    expect(validateDisplayName('あ'.repeat(MAX_TITLE_LENGTH + 1))).not.toBeNull();
  });
});

describe('validateSkillForm', () => {
  const known = new Set(['aws', 'gcp', 'azure']);
  const registered = new Set(['aws']);
  const valid = { skillId: 'gcp', level: 3, yearsText: '2', memo: '  検証環境の構築  ' };

  it('正しい入力からスキルを作る（メモは前後の空白を除く）', () => {
    expect(validateSkillForm(valid, known, registered)).toEqual({
      ok: true,
      value: { skillId: 'gcp', level: 3, years: 2, memo: '検証環境の構築' },
    });
  });

  it('未選択・未入力をまとめて指摘する', () => {
    const result = validateSkillForm({ skillId: '', level: 0, yearsText: '', memo: '' }, known, registered);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(['level', 'skillId', 'years']);
  });

  it('登録済みのスキルは追加できない', () => {
    const result = validateSkillForm({ ...valid, skillId: 'aws' }, known, registered);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.skillId).toContain('登録済み');
  });

  it('編集中のスキル自身は重複とみなさない（マスタにないIDでも編集できる）', () => {
    expect(validateSkillForm({ ...valid, skillId: 'aws' }, known, registered, 'aws').ok).toBe(true);
    expect(validateSkillForm({ ...valid, skillId: 'old' }, known, new Set(['old']), 'old').ok).toBe(true);
  });

  it('追加時はマスタにないスキルを受け付けない', () => {
    expect(validateSkillForm({ ...valid, skillId: 'unknown' }, known, registered).ok).toBe(false);
  });

  it('レベルは 1〜5 の整数、メモは上限文字数まで', () => {
    expect(validateSkillForm({ ...valid, level: 6 }, known, registered).ok).toBe(false);
    expect(validateSkillForm({ ...valid, level: 2.5 }, known, registered).ok).toBe(false);
    expect(validateSkillForm({ ...valid, memo: 'a'.repeat(MAX_MEMO_LENGTH + 1) }, known, registered).ok).toBe(false);
  });
});

describe('validateCertificationForm', () => {
  const known = new Set(['ccna', 'nw', 'sc']);
  const registered = new Set(['ccna']);

  it('取得済みは取得年月を、受験予定は予定年月を持つ', () => {
    expect(
      validateCertificationForm({ certId: 'nw', status: 'acquired', acquiredAt: '2024-10', plannedAt: '2027-01' }, known, registered),
    ).toEqual({ ok: true, value: { certId: 'nw', status: 'acquired', acquiredAt: '2024-10' } });
    expect(
      validateCertificationForm({ certId: 'nw', status: 'planned', acquiredAt: '2024-10', plannedAt: '2027-01' }, known, registered),
    ).toEqual({ ok: true, value: { certId: 'nw', status: 'planned', plannedAt: '2027-01' } });
    expect(
      validateCertificationForm({ certId: 'nw', status: 'studying', acquiredAt: '2024-10', plannedAt: '2027-01' }, known, registered),
    ).toEqual({ ok: true, value: { certId: 'nw', status: 'studying' } });
  });

  it('年月は任意だが、入れた場合は YYYY-MM でなければエラー', () => {
    expect(validateCertificationForm({ certId: 'nw', status: 'acquired', acquiredAt: '', plannedAt: '' }, known, registered)).toEqual({
      ok: true,
      value: { certId: 'nw', status: 'acquired' },
    });
    const bad = validateCertificationForm({ certId: 'nw', status: 'acquired', acquiredAt: '2024/10', plannedAt: '' }, known, registered);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors.acquiredAt).toBeDefined();
    // ステータスに関係ない欄の不正値は無視する
    expect(validateCertificationForm({ certId: 'nw', status: 'studying', acquiredAt: 'x', plannedAt: 'y' }, known, registered).ok).toBe(true);
  });

  it('未選択・不正なステータス・登録済み資格はエラー', () => {
    const empty = validateCertificationForm({ certId: '', status: '', acquiredAt: '', plannedAt: '' }, known, registered);
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(Object.keys(empty.errors).sort()).toEqual(['certId', 'status']);
    expect(validateCertificationForm({ certId: 'sc', status: 'passed', acquiredAt: '', plannedAt: '' }, known, registered).ok).toBe(false);
    expect(validateCertificationForm({ certId: 'ccna', status: 'acquired', acquiredAt: '', plannedAt: '' }, known, registered).ok).toBe(false);
    expect(
      validateCertificationForm({ certId: 'ccna', status: 'acquired', acquiredAt: '', plannedAt: '' }, known, registered, 'ccna').ok,
    ).toBe(true);
  });
});

describe('validateMilestoneForm', () => {
  it('正しい入力からマイルストーンを作る', () => {
    expect(validateMilestoneForm({ date: '2025-04', title: ' 昇格 ', note: ' メモ ' }, 'ms-1')).toEqual({
      ok: true,
      value: { id: 'ms-1', date: '2025-04', title: '昇格', note: 'メモ' },
    });
  });

  it('年月・タイトルは必須で、形式と長さを確認する', () => {
    const empty = validateMilestoneForm({ date: '', title: '   ', note: '' }, 'x');
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(Object.keys(empty.errors).sort()).toEqual(['date', 'title']);
    expect(validateMilestoneForm({ date: '2025-13', title: 'a', note: '' }, 'x').ok).toBe(false);
    expect(validateMilestoneForm({ date: '2025-01', title: 'a'.repeat(MAX_TITLE_LENGTH + 1), note: '' }, 'x').ok).toBe(false);
    expect(validateMilestoneForm({ date: '2025-01', title: 'a', note: 'a'.repeat(MAX_MEMO_LENGTH + 1) }, 'x').ok).toBe(false);
  });
});
