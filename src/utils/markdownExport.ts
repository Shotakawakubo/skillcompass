// 職務経歴書用の Markdown を作る（純粋関数）

import type { DiagnosisResult, MasterData, UserData } from '../types/skill';
import { CATEGORY_IDS } from '../types/skill';
import { CERT_STATUS_LABELS, ENGLISH_LABELS, ESTIMATE_NOTE, ROLE_LEVEL_LABELS } from '../constants/labels';
import { sortCertifications } from './sorters';

export interface ResumeMarkdownOptions {
  /** 想定年収（推定値）を含めるか。既定は含めない */
  includeSalary?: boolean;
}

/** Markdown の記号として解釈される文字をエスケープし、改行は空白にする（1行の文脈で使う） */
export function escapeMarkdownInline(text: string): string {
  return text
    .replace(/\r\n|\r|\n/g, ' ')
    .replace(/[\\`*_[\]<>|#~]/g, (c) => `\\${c}`)
    .trim();
}

/** 年月（YYYY-MM）を「2024年4月」に */
function formatYearMonth(ym: string): string {
  const [y, m] = ym.split('-');
  return `${y}年${Number(m)}月`;
}

function formatYears(years: number): string {
  return `${years}年`;
}

/**
 * 職務経歴書に貼れる Markdown を返す。
 * 構成: 見出し / プロフィール / 領域別スキル一覧 / 保有資格（取得年月順）/ 学習中・受験予定の資格 / マイルストーン
 * （includeSalary のときだけ末尾に想定年収）。
 */
export function toResumeMarkdown(
  user: UserData,
  master: MasterData,
  diagnosis: DiagnosisResult,
  options: ResumeMarkdownOptions = {},
): string {
  const lines: string[] = [];
  const name = user.profile.displayName.trim();
  lines.push(name ? `# スキルシート（${escapeMarkdownInline(name)}）` : '# スキルシート', '');

  // プロフィール
  lines.push('## プロフィール', '');
  lines.push(`- 経験年数: ${formatYears(user.profile.yearsOfExperience)}`);
  lines.push(`- 役割レベル: ${ROLE_LEVEL_LABELS[user.profile.roleLevel]}`);
  if (user.profile.english !== 'none') lines.push(`- 英語力: ${ENGLISH_LABELS[user.profile.english]}`);
  lines.push('');

  // スキル（領域ごと。Lv の高い順、同じなら年数の長い順）
  const skillById = new Map(master.skills.skills.map((s) => [s.id, s]));
  lines.push('## スキル', '');
  const known = user.skills.filter((s) => skillById.has(s.skillId));
  if (known.length === 0) {
    lines.push('登録なし', '');
  } else {
    for (const categoryId of CATEGORY_IDS) {
      const inCategory = known
        .filter((s) => skillById.get(s.skillId)?.category === categoryId)
        .sort((a, b) => b.level - a.level || b.years - a.years);
      if (inCategory.length === 0) continue;
      const label = master.skills.categories.find((c) => c.id === categoryId)?.label ?? categoryId;
      lines.push(`### ${escapeMarkdownInline(label)}`, '');
      lines.push('| スキル | レベル | 実務年数 | 実務エピソード |', '| --- | --- | --- | --- |');
      for (const s of inCategory) {
        const skillName = skillById.get(s.skillId)?.name ?? s.skillId;
        lines.push(
          `| ${escapeMarkdownInline(skillName)} | Lv.${s.level} | ${formatYears(s.years)} | ${escapeMarkdownInline(s.memo)} |`,
        );
      }
      lines.push('');
    }
  }

  // 資格
  const certName = (id: string) => master.certifications.certifications.find((c) => c.id === id)?.name ?? id;
  const sorted = sortCertifications(user.certifications);
  const acquired = sorted.filter((c) => c.status === 'acquired');
  const others = sorted.filter((c) => c.status !== 'acquired');

  lines.push('## 保有資格', '');
  if (acquired.length === 0) {
    lines.push('なし', '');
  } else {
    for (const c of acquired) {
      const date = c.acquiredAt ? `${formatYearMonth(c.acquiredAt)} ` : '';
      lines.push(`- ${date}${escapeMarkdownInline(certName(c.certId))}`);
    }
    lines.push('');
  }

  if (others.length > 0) {
    lines.push('## 学習中・受験予定の資格', '');
    for (const c of others) {
      const date = c.status === 'planned' && c.plannedAt ? `（${formatYearMonth(c.plannedAt)} 受験予定）` : '';
      lines.push(`- ${escapeMarkdownInline(certName(c.certId))}: ${CERT_STATUS_LABELS[c.status]}${date}`);
    }
    lines.push('');
  }

  // マイルストーン（古い順）
  if (user.milestones.length > 0) {
    lines.push('## キャリアのマイルストーン', '');
    const milestones = [...user.milestones].sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? -1 : 1));
    for (const m of milestones) {
      const note = m.note.trim() ? ` — ${escapeMarkdownInline(m.note)}` : '';
      lines.push(`- ${formatYearMonth(m.date)} ${escapeMarkdownInline(m.title)}${note}`);
    }
    lines.push('');
  }

  if (options.includeSalary && diagnosis.best) {
    const best = diagnosis.best;
    lines.push('## 想定年収（推定値）', '');
    lines.push(`- ${escapeMarkdownInline(best.roleName)}（マッチ度 ${best.match}%）: ${best.salary.min}〜${best.salary.max}万円`);
    lines.push('', `※ ${ESTIMATE_NOTE}`, '');
  }

  return `${lines.join('\n').trimEnd()}\n`;
}
