// #/diagnosis 適正年収・職種チェッカー＆What-If（ランキング・What-If・Markdown出力・シェアURL・閲覧モード）

import { useEffect, useMemo, useState } from 'react';
import type { DiagnosisDiff, MasterData, RoleDiagnosis, UserData } from '../types/skill';
import { ESTIMATE_NOTE } from '../constants/labels';
import { applyWhatIf, diagnose, diffDiagnosis } from '../utils/calculator';
import { copyText } from '../utils/clipboard';
import { toResumeMarkdown } from '../utils/markdownExport';
import { buildHash, navigate, useHashRoute } from '../utils/router';
import type { ValidationResult } from '../utils/storage';
import { SHARE_URL_SOFT_LIMIT, decodeShareData, encodeShareData, isUserDataEmpty } from '../utils/storage';
import { buildWhatIfInput } from '../utils/whatIf';
import { PageHeading } from '../components/PageHeading';
import { WhatIfPanel } from '../components/WhatIfPanel';
import { primaryButton, secondaryButton } from '../components/buttonStyles';
import { useMasterData } from '../state/MasterDataContext';
import { useUserData } from '../state/UserDataContext';

/** 既定で表示する職種の数 */
const TOP_COUNT = 5;

export const SHARED_IMPORT_CONFIRM =
  '現在のデータを、共有されたデータで置き換えます（表示名とメモは含まれていません）。よろしいですか？';
export const WHATIF_APPLY_CONFIRM = 'チェックした資格を取得済み、スキルを Lv.3 以上として台帳に反映します。よろしいですか？';

function percent(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}

function RoleRow({
  role,
  rank,
  master,
  change,
}: {
  role: RoleDiagnosis;
  rank: number;
  master: MasterData;
  change?: { rankDelta: number; matchDelta: number };
}) {
  const categoryLabel = (id: string) => master.skills.categories.find((c) => c.id === id)?.label ?? id;
  const certName = (id: string) => master.certifications.certifications.find((c) => c.id === id)?.name ?? id;
  const skillName = (id: string) => master.skills.skills.find((s) => s.id === id)?.name ?? id;
  const description = master.roles.roles.find((r) => r.id === role.roleId)?.description;

  return (
    <li className="rounded-lg border border-slate-200 bg-white p-4" data-role={role.roleId}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-sm font-bold tabular-nums text-slate-600">{rank}位</span>
        <h3 className="text-base font-bold text-slate-900">{role.roleName}</h3>
        {change && change.rankDelta !== 0 && (
          <span className={`text-xs font-semibold ${change.rankDelta > 0 ? 'text-teal-800' : 'text-red-700'}`}>
            {change.rankDelta > 0 ? `↑${change.rankDelta}` : `↓${Math.abs(change.rankDelta)}`}
          </span>
        )}
        <span className="ml-auto text-sm text-slate-800">
          想定年収 <strong className="tabular-nums">{role.salary.min}〜{role.salary.max}</strong> 万円
        </span>
      </div>
      {description && <p className="mt-0.5 text-xs text-slate-600">{description}</p>}

      <div className="mt-2 flex items-center gap-2">
        <span className="w-14 shrink-0 text-xs text-slate-600">マッチ度</span>
        <span className="h-3 flex-1 overflow-hidden rounded bg-slate-100" aria-hidden="true">
          <span className="block h-full rounded bg-teal-600" style={{ width: `${role.match}%` }} />
        </span>
        <span className="w-20 shrink-0 text-right text-sm font-bold tabular-nums text-slate-900">
          {role.match}%
          {change && change.matchDelta !== 0 && (
            <span className={`ml-1 text-xs ${change.matchDelta > 0 ? 'text-teal-800' : 'text-red-700'}`}>
              {change.matchDelta > 0 ? '+' : '−'}
              {Math.abs(change.matchDelta)}
            </span>
          )}
        </span>
      </div>

      <dl className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
        {(
          [
            ['充足度', role.breakdown.profileFit],
            ['キースキル', role.breakdown.keySkillRate],
            ['キー資格', role.breakdown.keyCertRate],
          ] as const
        ).map(([label, rate]) => (
          <div key={label} className="rounded bg-slate-50 px-1 py-1">
            <dt className="text-slate-600">{label}</dt>
            <dd className="font-semibold tabular-nums text-slate-900">{percent(rate)}</dd>
          </div>
        ))}
      </dl>

      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-teal-800">不足している領域・キー資格・キースキル</summary>
        <div className="mt-2 space-y-2 text-sm">
          <div>
            <p className="text-xs font-semibold text-slate-700">不足領域</p>
            {role.gaps.length === 0 ? (
              <p className="text-xs text-slate-600">なし（基準をすべて満たしています）</p>
            ) : (
              <ul className="mt-0.5 flex flex-wrap gap-1">
                {role.gaps.map((g) => (
                  <li key={g.category} className="rounded bg-red-50 px-1.5 py-0.5 text-xs text-red-800">
                    {categoryLabel(g.category)} {g.current}/{g.required}（−{g.shortfall}）
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-700">未取得のキー資格</p>
            <p className="text-xs text-slate-800">
              {role.missingKeyCertifications.length === 0 ? 'なし' : role.missingKeyCertifications.map(certName).join('、')}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-700">Lv.3 に届いていないキースキル</p>
            <p className="text-xs text-slate-800">
              {role.missingKeySkills.length === 0 ? 'なし' : role.missingKeySkills.map(skillName).join('、')}
            </p>
          </div>
        </div>
      </details>
    </li>
  );
}

function ExportPanel({ user, master, shared }: { user: UserData; master: MasterData; shared: boolean }) {
  const [includeSalary, setIncludeSalary] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const diagnosis = useMemo(() => diagnose(user, master), [user, master]);

  const copyMarkdown = async () => {
    const ok = await copyText(toResumeMarkdown(user, master, diagnosis, { includeSalary }));
    setMessage(ok ? { ok, text: '職務経歴書用の Markdown をコピーしました。' } : { ok, text: 'コピーできませんでした。' });
  };

  const copyShareUrl = async () => {
    try {
      const encoded = await encodeShareData(user);
      const url = `${window.location.origin}${window.location.pathname}${buildHash('/diagnosis', { d: encoded })}`;
      setShareUrl(url);
      const ok = await copyText(url);
      const lengthNote = url.length > SHARE_URL_SOFT_LIMIT ? `（${url.length} 文字あり、環境によっては長すぎる場合があります）` : '';
      setMessage(
        ok
          ? { ok, text: `結果共有URLをコピーしました。表示名とメモは含まれません。${lengthNote}` }
          : { ok, text: 'コピーできませんでした。下のURLを手動でコピーしてください。' },
      );
    } catch {
      setMessage({ ok: false, text: 'このブラウザでは共有URLを作れませんでした。' });
    }
  };

  return (
    <section aria-labelledby="export-heading" className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 id="export-heading" className="text-lg font-bold text-slate-900">
        出力
      </h2>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={secondaryButton} onClick={() => void copyMarkdown()}>
          職務経歴書用 Markdown をコピー
        </button>
        <label className="flex items-center gap-1.5 text-sm text-slate-800">
          <input
            type="checkbox"
            checked={includeSalary}
            onChange={(e) => setIncludeSalary(e.target.checked)}
            className="h-4 w-4 accent-teal-700"
          />
          想定年収（推定値）も含める
        </label>
      </div>
      {!shared && (
        <div className="mt-3">
          <button type="button" className={secondaryButton} onClick={() => void copyShareUrl()}>
            結果共有URLをコピー
          </button>
          <p className="mt-1 text-xs text-slate-600">
            URLにデータを埋め込みます（サーバーには送信しません）。表示名とメモ（実務エピソード・マイルストーンの補足）は含めません。
          </p>
        </div>
      )}
      {message && (
        <p role="status" className={`mt-3 text-sm ${message.ok ? 'text-teal-800' : 'text-red-700'}`}>
          {message.text}
        </p>
      )}
      {shareUrl && (
        <label className="mt-2 block text-xs text-slate-600">
          共有URL
          <input
            readOnly
            value={shareUrl}
            onFocus={(e) => e.target.select()}
            className="mt-1 block w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs text-slate-800"
          />
        </label>
      )}
    </section>
  );
}

function DiagnosisView({ user, shared }: { user: UserData; shared: boolean }) {
  const master = useMasterData();
  const { dispatch } = useUserData();
  const [certIds, setCertIds] = useState<ReadonlySet<string>>(new Set());
  const [skillIds, setSkillIds] = useState<ReadonlySet<string>>(new Set());
  const [showAll, setShowAll] = useState(false);

  const before = useMemo(() => diagnose(user, master), [user, master]);
  const active = certIds.size + skillIds.size > 0;
  const whatIfUser = useMemo(
    () => (active ? applyWhatIf(user, buildWhatIfInput(certIds, skillIds)) : null),
    [active, user, certIds, skillIds],
  );
  const after = useMemo(() => (whatIfUser ? diagnose(whatIfUser, master) : null), [whatIfUser, master]);
  const diff: DiagnosisDiff | null = useMemo(() => (after ? diffDiagnosis(before, after) : null), [before, after]);

  const toggle = (set: ReadonlySet<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };
  const reset = () => {
    setCertIds(new Set());
    setSkillIds(new Set());
  };
  const apply = () => {
    if (!whatIfUser || !window.confirm(WHATIF_APPLY_CONFIRM)) return;
    dispatch({ type: 'data/replace', data: whatIfUser });
    reset();
  };

  const current = after ?? before;
  const ranking = showAll ? current.ranking : current.ranking.slice(0, TOP_COUNT);
  const changeOf = (roleId: string) => diff?.roles.find((r) => r.roleId === roleId);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="ranking-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="ranking-heading" className="text-lg font-bold text-slate-900">
              職種ランキング{active && <span className="ml-2 text-sm font-semibold text-orange-800">（What-If 適用中）</span>}
            </h2>
            <p className="text-xs text-slate-600">全 {current.ranking.length} 職種</p>
          </div>
          {current.best && (
            <p className="mt-1 text-sm text-slate-700">
              ベストマッチは <strong className="text-slate-900">{current.best.roleName}</strong>（マッチ度 {current.best.match}%、想定年収{' '}
              {current.best.salary.min}〜{current.best.salary.max} 万円）です。
            </p>
          )}
          <p className="mt-1 text-xs text-slate-600">{ESTIMATE_NOTE}</p>
          <ol className="mt-3 space-y-3">
            {ranking.map((role, i) => {
              const c = changeOf(role.roleId);
              return (
                <RoleRow
                  key={role.roleId}
                  role={role}
                  rank={i + 1}
                  master={master}
                  change={c ? { rankDelta: c.rankDelta, matchDelta: c.matchDelta } : undefined}
                />
              );
            })}
          </ol>
          {current.ranking.length > TOP_COUNT && (
            <button type="button" className={`${secondaryButton} mt-3`} onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
              {showAll ? `上位 ${TOP_COUNT} 件だけ表示` : `すべて表示（${current.ranking.length} 職種）`}
            </button>
          )}
        </section>

        <div className="lg:sticky lg:top-4 lg:self-start">
          <WhatIfPanel
            user={user}
            master={master}
            before={before}
            after={after}
            diff={diff}
            certIds={certIds}
            skillIds={skillIds}
            onToggleCert={(id) => setCertIds((s) => toggle(s, id))}
            onToggleSkill={(id) => setSkillIds((s) => toggle(s, id))}
            onReset={reset}
            onApply={shared ? undefined : apply}
          />
        </div>
      </div>

      <ExportPanel user={user} master={master} shared={shared} />
    </div>
  );
}

type SharedState = { status: 'loading' } | { status: 'done'; result: ValidationResult };

export function DiagnosisPage() {
  const route = useHashRoute();
  const { user, dispatch } = useUserData();
  const encoded = route.query.d;
  const [shared, setShared] = useState<{ key: string; state: SharedState } | null>(null);

  useEffect(() => {
    if (encoded === undefined) return;
    let cancelled = false;
    void decodeShareData(encoded).then((result) => {
      if (!cancelled) setShared({ key: encoded, state: { status: 'done', result } });
    });
    return () => {
      cancelled = true;
    };
  }, [encoded]);

  // 読み込みが終わるまで（key が一致するまで）は loading とみなす
  const sharedState: SharedState | null =
    encoded === undefined ? null : shared?.key === encoded ? shared.state : { status: 'loading' };
  const sharedData = sharedState?.status === 'done' && sharedState.result.ok ? sharedState.result.data : null;
  const sharedError = sharedState?.status === 'done' && !sharedState.result.ok ? sharedState.result.error : null;

  const importShared = () => {
    if (!sharedData || !window.confirm(SHARED_IMPORT_CONFIRM)) return;
    dispatch({ type: 'data/replace', data: sharedData });
    navigate('/diagnosis');
  };

  const heading = (
    <PageHeading
      title="適正年収・職種チェッカー"
      description="向いている職種のランキングと想定年収、資格やスキルを追加したときの変化（What-If）を確認できます。"
    />
  );

  if (sharedState?.status === 'loading') {
    return (
      <>
        {heading}
        <p role="status" className="text-sm text-slate-700">
          共有データを読み込んでいます…
        </p>
      </>
    );
  }

  return (
    <>
      {heading}
      {sharedData && (
        <div role="region" aria-label="閲覧モード" className="mb-6 rounded-lg border-2 border-orange-300 bg-orange-50 p-4">
          <p className="font-bold text-orange-900">共有された診断結果を閲覧しています</p>
          <p className="mt-1 text-sm text-slate-800">
            このブラウザに保存されているあなたのデータは変更されません。What-If は試せますが、台帳には反映されません。
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={primaryButton} onClick={importShared}>
              自分のデータとして取り込む
            </button>
            <a href={buildHash('/diagnosis')} className={secondaryButton}>
              閉じて自分の結果を見る
            </a>
          </div>
        </div>
      )}
      {sharedError && (
        <div role="alert" className="mb-6 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-semibold">{sharedError}</p>
          <p className="mt-1">あなた自身のデータで診断結果を表示しています。</p>
        </div>
      )}

      {sharedData ? (
        <DiagnosisView key={`shared:${encoded ?? ''}`} user={sharedData} shared />
      ) : isUserDataEmpty(user) ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-700">
          スキルや資格を登録すると、職種ごとのマッチ度と想定年収を診断します。{' '}
          <a href={buildHash('/skills')} className="text-teal-800 underline">
            スキル台帳で登録する
          </a>
        </p>
      ) : (
        <DiagnosisView key="own" user={user} shared={false} />
      )}
    </>
  );
}
