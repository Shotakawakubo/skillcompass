import { describe, expect, it } from 'vitest';
import { diagnose } from '../src/utils/calculator';
import { escapeMarkdownInline, toResumeMarkdown } from '../src/utils/markdownExport';
import { loadMaster, makeUser } from './helpers';

const master = loadMaster();

describe('escapeMarkdownInline', () => {
  it('記号をエスケープし、改行は空白にする', () => {
    expect(escapeMarkdownInline('a|b *c* _d_ [e](f) <g> `h` #i \\j')).toBe(
      'a\\|b \\*c\\* \\_d\\_ \\[e\\](f) \\<g\\> \\`h\\` \\#i \\\\j',
    );
    expect(escapeMarkdownInline('1行目\n2行目\r\n3行目')).toBe('1行目 2行目 3行目');
  });
});

describe('toResumeMarkdown', () => {
  it('空データでも見出しとプロフィールが出て、年収は含めない', () => {
    const user = makeUser({ profile: { displayName: '' } });
    const md = toResumeMarkdown(user, master, diagnose(user, master));
    expect(md.startsWith('# スキルシート\n')).toBe(true);
    expect(md).toContain('## プロフィール');
    expect(md).toContain('- 経験年数: 5年');
    expect(md).toContain('## スキル\n\n登録なし');
    expect(md).toContain('## 保有資格\n\nなし');
    expect(md).not.toContain('想定年収');
    expect(md).not.toContain('## 学習中');
    expect(md).not.toContain('## キャリアのマイルストーン');
    expect(md.endsWith('\n')).toBe(true);
  });

  it('資格は取得年月の古い順、学習中・受験予定は別の節', () => {
    const user = makeUser({
      certifications: [
        { certId: 'aws_saa', status: 'acquired', acquiredAt: '2025-06' },
        { certId: 'cka', status: 'planned', plannedAt: '2027-04' },
        { certId: 'sg', status: 'acquired', acquiredAt: '2020-10' },
        { certId: 'ccna', status: 'studying' },
      ],
    });
    const md = toResumeMarkdown(user, master, diagnose(user, master));
    const name = (id: string) => master.certifications.certifications.find((c) => c.id === id)?.name ?? id;
    const held = md.slice(md.indexOf('## 保有資格'), md.indexOf('## 学習中'));
    expect(held.indexOf(name('sg'))).toBeLessThan(held.indexOf(name('aws_saa')));
    expect(held).toContain('2020年10月');
    const studying = md.slice(md.indexOf('## 学習中'));
    expect(studying).toContain(`${name('ccna')}: 学習中`);
    expect(studying).toContain('2027年4月 受験予定');
  });

  it('スキルを領域ごとの表にし、メモの特殊文字をエスケープする', () => {
    const user = makeUser({
      profile: { displayName: '山田*テスト' },
      skills: [
        { skillId: 'aws', level: 3, years: 2, memo: '構築|運用\n*自動化*' },
        { skillId: 'linux_admin', level: 4, years: 5, memo: '' },
      ],
      milestones: [
        { id: 'b', date: '2024-04', title: '移行_担当', note: '' },
        { id: 'a', date: '2020-04', title: '入社', note: '補足' },
      ],
    });
    const md = toResumeMarkdown(user, master, diagnose(user, master));
    expect(md).toContain('# スキルシート（山田\\*テスト）');
    expect(md).toContain('| スキル | レベル | 実務年数 | 実務エピソード |');
    expect(md).toContain('| Lv.3 | 2年 | 構築\\|運用 \\*自動化\\* |');
    const ms = md.slice(md.indexOf('## キャリアのマイルストーン'));
    expect(ms.indexOf('入社 — 補足')).toBeLessThan(ms.indexOf('移行\\_担当'));
  });

  it('オプションで想定年収（推定値）を含める', () => {
    const user = makeUser({ skills: [{ skillId: 'aws', level: 3, years: 2, memo: '' }] });
    const d = diagnose(user, master);
    const md = toResumeMarkdown(user, master, d, { includeSalary: true });
    expect(md).toContain('## 想定年収（推定値）');
    expect(md).toContain(`${d.best?.salary.min}〜${d.best?.salary.max}万円`);
    expect(md).toContain('推定値');
  });
});
