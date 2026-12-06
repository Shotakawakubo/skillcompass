// 画面表示用の日本語ラベル

import type {
  Area,
  CertificationStatus,
  EnglishLevel,
  RoleLevel,
  SkillLevel,
  TreeNodeStatus,
} from '../types/skill';

export const ROLE_LEVEL_LABELS: Record<RoleLevel, string> = {
  junior: 'ジュニア',
  middle: 'ミドル',
  senior: 'シニア',
  lead: 'リード',
  manager: 'マネージャー',
};

export const AREA_LABELS: Record<Area, string> = {
  tokyo: '東京',
  kanagawa: '神奈川',
  osaka: '大阪',
  nagoya: '名古屋',
  fukuoka: '福岡',
  remote: 'フルリモート',
  other: 'その他の地域',
};

export const ENGLISH_LABELS: Record<EnglishLevel, string> = {
  none: 'なし',
  reading: '読み書き（ドキュメント読解）',
  business: 'ビジネス会話',
  fluent: '流暢',
};

export const CERT_STATUS_LABELS: Record<CertificationStatus, string> = {
  acquired: '取得済み',
  studying: '学習中',
  planned: '受験予定',
};

export const TREE_STATUS_LABELS: Record<TreeNodeStatus, string> = {
  acquired: '習得済み',
  learning: '学習中',
  recommended: '次に狙える',
  locked: 'ロック中',
};

/** 熟練度 Lv.1〜5 の目安 */
export const SKILL_LEVEL_DESCRIPTIONS: Record<SkillLevel, string> = {
  1: '学習中・補助があれば作業できる',
  2: '手順書があれば一人で作業できる',
  3: '設計の意図を理解し、自力で構築・運用できる',
  4: '設計をリードし、他の人に教えられる',
  5: '組織の方針を決め、難しい問題を解決できる',
};

/** 年収表示に添える注記 */
export const ESTIMATE_NOTE =
  '年収・係数は一般的な公開情報の傾向をもとにした推定値です。実際の金額を保証するものではありません。';

/** プライバシーに関する注記 */
export const PRIVACY_NOTE = '入力したデータはこのブラウザ内（localStorage）にのみ保存され、外部へ送信されません。';
