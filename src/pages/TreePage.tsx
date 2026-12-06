// #/tree スキルツリー（4トラックのタブ、前提関係、ノード詳細とステータス切り替え）

import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { SkillTreeNode, TrackId, TreeNodeStatus } from '../types/skill';
import { TRACK_IDS } from '../types/skill';
import { CERT_STATUS_LABELS, TREE_STATUS_LABELS } from '../constants/labels';
import { calcTreeStatuses } from '../utils/calculator';
import { buildHash } from '../utils/router';
import { datedFileName, downloadBlob, shareImage, svgToPng } from '../utils/download';
import { downloadUserDataJson } from '../utils/storage';
import { buildTreeSvg, treeImageTitle } from '../utils/treeImage';
import { dependentNodes, layoutTrack, relatedRoles, treeNodeName } from '../utils/treeLayout';
import { PageHeading } from '../components/PageHeading';
import { SkillTreeSvg, StatusIcon, TREE_STATUS_STYLE } from '../components/SkillTreeSvg';
import { primaryButton, secondaryButton } from '../components/buttonStyles';
import { useMasterData } from '../state/MasterDataContext';
import { useUserData } from '../state/UserDataContext';

const STATUS_ORDER: readonly TreeNodeStatus[] = ['acquired', 'learning', 'recommended', 'locked'];

const STATUS_HINT: Record<TreeNodeStatus, string> = {
  acquired: '塗りつぶし＋チェック',
  learning: '太い枠＋進行中',
  recommended: '点線枠＋NEXT',
  locked: 'グレー＋鍵',
};

function StatusChip({ status }: { status: TreeNodeStatus }) {
  return (
    <span
      className={`inline-flex h-5 min-w-8 items-center justify-center rounded px-1 text-[10px] font-bold ${TREE_STATUS_STYLE[status].box} ${TREE_STATUS_STYLE[status].tag}`}
      aria-hidden="true"
    >
      <StatusIcon status={status} />
    </span>
  );
}

function Legend() {
  return (
    <ul aria-label="凡例" className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-700">
      {STATUS_ORDER.map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <StatusChip status={s} />
          <span>
            <span className="font-semibold text-slate-900">{TREE_STATUS_LABELS[s]}</span>（{STATUS_HINT[s]}）
          </span>
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="rounded-full border border-slate-400 bg-white px-1.5 text-[10px] leading-4 font-semibold text-slate-700" aria-hidden="true">
          ↗ 他1
        </span>
        他トラックに前提がある
      </li>
    </ul>
  );
}

interface DetailProps {
  node: SkillTreeNode;
  status: TreeNodeStatus;
  statuses: Record<string, TreeNodeStatus>;
  onSelect: (node: SkillTreeNode) => void;
}

function NodeDetail({ node, status, statuses, onSelect }: DetailProps) {
  const master = useMasterData();
  const { user, dispatch } = useUserData();
  const override = user.treeOverrides[node.id];
  const nodes = master.skillTree.nodes;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const trackLabel = (n: SkillTreeNode) => master.skillTree.tracks.find((t) => t.id === n.track)?.label ?? n.track;

  const skill = node.kind === 'skill' ? master.skills.skills.find((s) => s.id === node.refId) : undefined;
  const cert = node.kind === 'certification' ? master.certifications.certifications.find((c) => c.id === node.refId) : undefined;
  const userSkill = user.skills.find((s) => s.skillId === node.refId);
  const userCert = user.certifications.find((c) => c.certId === node.refId);
  const roles = relatedRoles(node, master);
  const prerequisites = node.prerequisites.map((id) => byId.get(id)).filter((n): n is SkillTreeNode => n !== undefined);
  const dependents = dependentNodes(node.id, nodes);

  const setOverride = (value: 'acquired' | 'learning' | null) =>
    dispatch({ type: 'tree/setOverride', nodeId: node.id, status: value });

  const renderNodeLink = (n: SkillTreeNode) => (
    <li key={n.id}>
      <button type="button" className="text-left text-sm text-teal-800 underline hover:text-teal-900" onClick={() => onSelect(n)}>
        {treeNodeName(n, master)}
      </button>
      <span className="ml-1 text-xs text-slate-600">
        （{n.track !== node.track ? `${trackLabel(n)}・` : ''}
        {TREE_STATUS_LABELS[statuses[n.id] ?? 'locked']}）
      </span>
    </li>
  );

  return (
    <section aria-labelledby="node-detail-heading" className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs font-medium text-slate-600">
        {trackLabel(node)} ・ {node.kind === 'skill' ? 'スキル' : '資格'}
      </p>
      <h2 id="node-detail-heading" className="mt-0.5 text-lg font-bold text-slate-900">
        {treeNodeName(node, master)}
      </h2>
      <p className="mt-1 flex items-center gap-1.5 text-sm" aria-live="polite">
        <StatusChip status={status} />
        <span className="font-semibold text-slate-900">{TREE_STATUS_LABELS[status]}</span>
        <span className="text-xs text-slate-600">{override ? '（手動で設定）' : '（台帳から自動判定）'}</span>
      </p>

      {skill && <p className="mt-3 text-sm text-slate-700">{skill.description}</p>}
      {cert && (
        <p className="mt-3 text-sm text-slate-700">
          {cert.issuer} ・ 難易度 {cert.difficulty}/5{cert.requiresRenewal ? ' ・ 更新制あり' : ''}
        </p>
      )}

      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        {node.kind === 'skill' && (
          <>
            <dt className="text-slate-600">習得の目安</dt>
            <dd className="text-slate-900">Lv.{node.requiredLevel ?? 1} 以上</dd>
          </>
        )}
        <dt className="text-slate-600">台帳の登録</dt>
        <dd className="text-slate-900">
          {node.kind === 'skill'
            ? userSkill
              ? `Lv.${userSkill.level}・実務 ${userSkill.years} 年`
              : '未登録'
            : userCert
              ? CERT_STATUS_LABELS[userCert.status]
              : '未登録'}
        </dd>
      </dl>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">前提</h3>
          {prerequisites.length === 0 ? (
            <p className="mt-1 text-sm text-slate-600">なし（最初に取り組めます）</p>
          ) : (
            <ul className="mt-1 space-y-1">{prerequisites.map(renderNodeLink)}</ul>
          )}
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">次に解放される</h3>
          {dependents.length === 0 ? (
            <p className="mt-1 text-sm text-slate-600">なし</p>
          ) : (
            <ul className="mt-1 space-y-1">{dependents.map(renderNodeLink)}</ul>
          )}
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">関連する職種</h3>
          {roles.length === 0 ? (
            <p className="mt-1 text-sm text-slate-600">キーになる職種はありません</p>
          ) : (
            <ul className="mt-1 flex flex-wrap gap-1">
              {roles.map((r) => (
                <li key={r.id} className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-800">
                  {r.name}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-4 border-t border-slate-200 pt-3">
        <p className="text-xs text-slate-600">ステータスを手動で切り替える（台帳のデータは変わりません）</p>
        <div role="group" aria-label="ステータスの切り替え" className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={secondaryButton} aria-pressed={override === 'acquired'} onClick={() => setOverride('acquired')}>
            ✓ 習得済みにする
          </button>
          <button type="button" className={secondaryButton} aria-pressed={override === 'learning'} onClick={() => setOverride('learning')}>
            ◐ 学習中にする
          </button>
          <button type="button" className={secondaryButton} disabled={!override} onClick={() => setOverride(null)}>
            自動判定に戻す
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-600">
          レベルや取得状況を記録するなら{' '}
          <a href={buildHash('/skills')} className="text-teal-800 underline">
            スキル台帳
          </a>{' '}
          で登録すると、自動判定に反映されます。
        </p>
      </div>
    </section>
  );
}

function TreeSavePanel({ statuses }: { statuses: Record<string, TreeNodeStatus> }) {
  const master = useMasterData();
  const { user, savePending, saveFailed } = useUserData();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<'save' | 'share' | null>(null);
  const [includeName, setIncludeName] = useState(true);
  const overrideCount = Object.keys(user.treeOverrides).length;
  const hasName = user.profile.displayName.trim() !== '';

  const title = treeImageTitle(user.profile.displayName, includeName, new Date());
  const image = useMemo(() => buildTreeSvg(master, statuses, title), [master, statuses, title]);

  // 共有メニューはボタン操作の直後でないと開けない端末があるため、PNG を先に作っておく
  const pngRef = useRef<{ svg: string; blob: Blob } | null>(null);
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      svgToPng(image.svg, image.width, image.height)
        .then((blob) => {
          if (!cancelled) pngRef.current = { svg: image.svg, blob };
        })
        .catch(() => {
          // 作れなかったときはボタンを押したときにもう一度試す
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [image]);

  const makePng = async (): Promise<Blob> => {
    const cached = pngRef.current;
    if (cached && cached.svg === image.svg) return cached.blob;
    return svgToPng(image.svg, image.width, image.height);
  };

  const saveImage = async () => {
    setBusy('save');
    const now = new Date();
    try {
      downloadBlob(await makePng(), datedFileName('skillcompass-tree', 'png', now));
      setMessage({ ok: true, text: 'ツリーを画像（PNG）で保存しました。' });
    } catch {
      // PNG にできない環境では SVG のまま保存する
      downloadBlob(new Blob([image.svg], { type: 'image/svg+xml' }), datedFileName('skillcompass-tree', 'svg', now));
      setMessage({ ok: true, text: 'PNG にできなかったため、SVG 形式で保存しました。' });
    } finally {
      setBusy(null);
    }
  };

  const shareTreeImage = async () => {
    setBusy('share');
    try {
      const result = await shareImage(await makePng(), datedFileName('skillcompass-tree', 'png'), title);
      if (result === 'shared') setMessage({ ok: true, text: 'ツリーの画像を共有しました。' });
      else if (result === 'copied')
        setMessage({ ok: true, text: 'ツリーの画像をコピーしました。チャットやメールに貼り付けて送れます。' });
      else if (result === 'downloaded')
        setMessage({ ok: true, text: 'この環境では直接共有できないため、画像を保存しました。保存した画像を送ってください。' });
      else setMessage(null);
    } catch {
      setMessage({ ok: false, text: '画像を作れませんでした。「画像（PNG）で保存」をお試しください。' });
    } finally {
      setBusy(null);
    }
  };

  const saveBackup = () => {
    downloadUserDataJson(user);
    setMessage({ ok: true, text: 'データをバックアップ（JSON）しました。スキル台帳の「JSON インポート」で復元できます。' });
  };

  return (
    <section aria-labelledby="tree-save-heading" className="mb-4 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="tree-save-heading" className="text-sm font-bold text-slate-900">
            ツリーの保存・共有
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            {saveFailed
              ? '⚠ このブラウザに保存できませんでした。バックアップを保存してください。'
              : savePending
                ? '保存中…'
                : `✓ ツリーの状態（手動設定 ${overrideCount} 件を含む）はこのブラウザに自動で保存されています。`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={primaryButton}
            onClick={() => void shareTreeImage()}
            disabled={busy !== null}
          >
            {busy === 'share' ? '作成中…' : '画像で共有'}
          </button>
          <button type="button" className={secondaryButton} onClick={() => void saveImage()} disabled={busy !== null}>
            {busy === 'save' ? '作成中…' : '画像（PNG）で保存'}
          </button>
          <button type="button" className={secondaryButton} onClick={saveBackup}>
            バックアップ（JSON）
          </button>
        </div>
      </div>
      {hasName && (
        <label className="mt-2 flex w-fit items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            name="tree-image-name"
            checked={includeName}
            onChange={(e) => setIncludeName(e.target.checked)}
            className="h-4 w-4 accent-teal-700"
          />
          画像に表示名（{user.profile.displayName.trim()}）を入れる
        </label>
      )}
      {message && (
        <p role="status" className={`mt-2 text-sm ${message.ok ? 'text-teal-800' : 'text-red-700'}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}

export function TreePage() {
  const master = useMasterData();
  const { user } = useUserData();
  const [trackId, setTrackId] = useState<TrackId>('network');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const tabRefs = useRef<Partial<Record<TrackId, HTMLButtonElement | null>>>({});
  const detailRef = useRef<HTMLDivElement>(null);

  const statuses = useMemo(() => calcTreeStatuses(user, master), [user, master]);
  const layout = useMemo(() => layoutTrack(master.skillTree.nodes, trackId), [master, trackId]);
  const nodeById = useMemo(() => new Map(master.skillTree.nodes.map((n) => [n.id, n])), [master]);
  const overridden = useMemo(() => new Set(Object.keys(user.treeOverrides)), [user.treeOverrides]);
  const tracks = master.skillTree.tracks;

  const selected = selectedId ? nodeById.get(selectedId) : undefined;

  const nameOf = (id: string) => {
    const n = nodeById.get(id);
    return n ? treeNodeName(n, master) : id;
  };
  const trackLabelOf = (id: string) => {
    const n = nodeById.get(id);
    return tracks.find((t) => t.id === n?.track)?.label ?? '';
  };

  const selectNode = (node: SkillTreeNode, scroll: boolean) => {
    setTrackId(node.track);
    setSelectedId(node.id);
    if (scroll) requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  };

  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const index = TRACK_IDS.indexOf(trackId);
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = (index + 1) % TRACK_IDS.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + TRACK_IDS.length) % TRACK_IDS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TRACK_IDS.length - 1;
    if (next === null) return;
    e.preventDefault();
    const id = TRACK_IDS[next];
    if (id) {
      setTrackId(id);
      tabRefs.current[id]?.focus();
    }
  };

  const countIn = (id: TrackId, status: TreeNodeStatus) =>
    master.skillTree.nodes.filter((n) => n.track === id && statuses[n.id] === status).length;
  const totalIn = (id: TrackId) => master.skillTree.nodes.filter((n) => n.track === id).length;
  const currentTrack = tracks.find((t) => t.id === trackId);

  return (
    <>
      <PageHeading title="スキルツリー" description="次に習得すると良いスキルや資格を、前提関係とあわせて確認できます。" />
      <TreeSavePanel statuses={statuses} />

      <div role="tablist" aria-label="トラック" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TRACK_IDS.map((id) => {
          const track = tracks.find((t) => t.id === id);
          const active = id === trackId;
          return (
            <button
              key={id}
              ref={(el) => {
                tabRefs.current[id] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={active}
              aria-controls="tree-panel"
              tabIndex={active ? 0 : -1}
              onClick={() => setTrackId(id)}
              onKeyDown={onTabKeyDown}
              className={`rounded-lg border px-3 py-2 text-left ${
                active ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <span className="block text-sm font-bold">{track?.label ?? id}</span>
              <span className={`block text-xs ${active ? 'text-teal-50' : 'text-slate-600'}`}>
                習得 {countIn(id, 'acquired')}/{totalIn(id)}・NEXT {countIn(id, 'recommended')}
              </span>
            </button>
          );
        })}
      </div>

      <section
        id="tree-panel"
        role="tabpanel"
        aria-labelledby={`tab-${trackId}`}
        className="mt-4 rounded-lg border border-slate-200 bg-white p-4"
      >
        <p className="text-sm text-slate-700">{currentTrack?.description}</p>
        <div className="mt-3">
          <Legend />
        </div>
        <div
          className="mt-4 overflow-x-auto pb-2"
          tabIndex={0}
          role="region"
          aria-label={`${currentTrack?.label ?? ''}のツリー（横にスクロールできます）`}
        >
          <SkillTreeSvg
            layout={layout}
            statuses={statuses}
            nameOf={nameOf}
            trackLabelOf={trackLabelOf}
            selectedId={selectedId}
            onSelect={(id) => {
              const n = nodeById.get(id);
              if (n) selectNode(n, true);
            }}
            overridden={overridden}
          />
        </div>
        <p className="mt-2 text-xs text-slate-600">
          ノードを選ぶと詳細を表示します。学習順序と必要レベルは一般的な傾向をもとにした目安（推定）です。
        </p>
      </section>

      <div ref={detailRef} className="mt-4 scroll-mt-4">
        {selected ? (
          <NodeDetail
            node={selected}
            status={statuses[selected.id] ?? 'locked'}
            statuses={statuses}
            onSelect={(n) => selectNode(n, false)}
          />
        ) : (
          <p className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600">
            ツリーのノードを選ぶと、説明・前提・関連する職種を確認し、ステータスを切り替えられます。
          </p>
        )}
      </div>
    </>
  );
}
