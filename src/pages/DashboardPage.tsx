// #/ ダッシュボード（サマリーカード・レーダーチャート・タイムライン）

import { useMemo } from 'react';
import { buildHash } from '../utils/router';
import { diagnose } from '../utils/calculator';
import { isUserDataEmpty } from '../utils/storage';
import { ESTIMATE_NOTE } from '../constants/labels';
import { PageHeading } from '../components/PageHeading';
import { RadarChart } from '../components/RadarChart';
import { CareerTimeline } from '../components/CareerTimeline';
import { primaryButton, secondaryButton } from '../components/buttonStyles';
import { useMasterData } from '../state/MasterDataContext';
import { useSampleData } from '../state/useSampleData';
import { useUserData } from '../state/UserDataContext';

function EmptyDashboard() {
  const sample = useSampleData();
  return (
    <section className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
      <h2 className="text-lg font-bold text-slate-900">まだデータがありません</h2>
      <p className="mt-2 text-sm text-slate-600">
        サンプルデータで画面を試すか、自分のスキルを登録して始めましょう。
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button type="button" className={primaryButton} onClick={() => void sample.loadSample()} disabled={sample.loading}>
          {sample.loading ? '読み込み中…' : 'サンプルデータを読み込む'}
        </button>
        <a href={buildHash('/skills')} className={secondaryButton}>
          スキルを登録する
        </a>
      </div>
      {sample.error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {sample.error}
        </p>
      )}
    </section>
  );
}

function Summary() {
  const master = useMasterData();
  const { user, dispatch } = useUserData();
  const result = useMemo(() => diagnose(user, master), [user, master]);
  const best = result.best;
  const targetId = user.profile.targetRoleId;
  const targetRole = master.roles.roles.find((r) => r.id === targetId) ?? null;
  const targetDiagnosis = targetRole ? result.ranking.find((r) => r.roleId === targetRole.id) : undefined;
  const targetRank = targetDiagnosis ? result.ranking.indexOf(targetDiagnosis) + 1 : 0;

  const items = [
    {
      label: '想定年収レンジ（推定値）',
      value: best ? `${best.salary.min}〜${best.salary.max}` : '—',
      unit: best ? '万円' : '',
      sub: best ? `${best.roleName} の場合` : '',
    },
    {
      label: 'ベストマッチ職種',
      value: best ? best.roleName : '—',
      unit: '',
      sub: best ? `マッチ度 ${best.match}%` : '',
    },
    { label: '登録スキル数', value: String(result.skillCount), unit: '件', sub: '' },
    { label: '取得資格数', value: String(result.acquiredCertCount), unit: '件', sub: '' },
  ];

  return (
    <div className="space-y-6">
      <section aria-labelledby="summary-heading">
        <h2 id="summary-heading" className="sr-only">
          サマリー
        </h2>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {items.map((item) => (
            <div key={item.label} className="rounded-lg border border-slate-200 bg-white p-4">
              <dt className="text-xs font-medium text-slate-600">{item.label}</dt>
              <dd className="mt-1">
                <span className="text-lg font-bold text-slate-900 sm:text-xl">{item.value}</span>
                {item.unit && <span className="ml-1 text-sm text-slate-700">{item.unit}</span>}
                {item.sub && <span className="mt-0.5 block text-xs text-slate-600">{item.sub}</span>}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-xs text-slate-600">{ESTIMATE_NOTE}</p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="radar-heading" className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="radar-heading" className="text-lg font-bold text-slate-900">
              領域スコア
            </h2>
            <div>
              <label htmlFor="dashboard-target" className="block text-xs font-medium text-slate-700">
                重ねる目標職種
              </label>
              <select
                id="dashboard-target"
                className="mt-0.5 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900"
                value={targetRole?.id ?? ''}
                onChange={(e) => dispatch({ type: 'profile/update', patch: { targetRoleId: e.target.value || null } })}
              >
                <option value="">重ねない</option>
                {master.roles.roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {targetDiagnosis && (
            <p className="mt-2 text-sm text-slate-700">
              {targetDiagnosis.roleName} とのマッチ度{' '}
              <strong className="tabular-nums text-slate-900">{targetDiagnosis.match}%</strong>
              （全 {result.ranking.length} 職種中 {targetRank} 位）
            </p>
          )}
          <div className="mt-3">
            <RadarChart
              categories={master.skills.categories}
              scores={result.categoryScores}
              target={targetRole ? { name: targetRole.name, requirements: targetRole.requirements } : null}
            />
          </div>
          <p className="mt-2 text-xs text-slate-600">
            スコアは熟練度・実務年数・取得済み資格から計算した0〜100の値です。目標職種の基準値も推定値です。
          </p>
        </section>

        <CareerTimeline />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useUserData();
  const empty = isUserDataEmpty(user);
  const name = user.profile.displayName.trim();

  return (
    <>
      <PageHeading
        title="ダッシュボード"
        description={name ? `${name} さんのスキルと想定年収の概要です。` : 'スキルと想定年収の概要です。'}
      />
      {empty ? <EmptyDashboard /> : <Summary />}
    </>
  );
}
