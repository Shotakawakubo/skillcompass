// 資格・キャリアのタイムライン（取得済み資格・マイルストーン・受験予定を日付順に表示）

import { useMemo } from 'react';
import type { TimelineEntry, TimelineKind } from '../utils/timeline';
import { buildTimeline, toYearMonth } from '../utils/timeline';
import { buildHash } from '../utils/router';
import { useMasterData } from '../state/MasterDataContext';
import { useUserData } from '../state/UserDataContext';

/** 種類ごとの見た目（色と記号・文字の両方で区別する） */
const KIND_STYLE: Record<TimelineKind, { icon: string; label: string; dot: string; badge: string }> = {
  certAcquired: {
    icon: '✓',
    label: '資格取得',
    dot: 'border-teal-700 bg-teal-700 text-white',
    badge: 'bg-teal-50 text-teal-800',
  },
  milestone: {
    icon: '★',
    label: 'キャリア',
    dot: 'border-slate-600 bg-white text-slate-700',
    badge: 'bg-slate-100 text-slate-700',
  },
  certPlanned: {
    icon: '◇',
    label: '受験予定',
    dot: 'border-orange-700 border-dashed bg-white text-orange-700',
    badge: 'bg-orange-50 text-orange-800',
  },
};

function formatYearMonth(ym: string): string {
  const [y, m] = ym.split('-');
  return `${y}年${Number(m)}月`;
}

function Entry({ entry }: { entry: TimelineEntry }) {
  const style = KIND_STYLE[entry.kind];
  return (
    <li className="relative pb-4 pl-8 last:pb-0">
      <span
        className={`absolute left-0 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-bold ${style.dot}`}
        aria-hidden="true"
      >
        {style.icon}
      </span>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <time dateTime={entry.date} className="text-xs font-semibold tabular-nums text-slate-600">
          {formatYearMonth(entry.date)}
        </time>
        <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${style.badge}`}>{style.label}</span>
      </div>
      <p className={`mt-0.5 text-sm font-semibold ${entry.future ? 'text-slate-700' : 'text-slate-900'}`}>{entry.title}</p>
      {entry.kind === 'milestone' && entry.note && <p className="mt-0.5 whitespace-pre-wrap text-xs text-slate-600">{entry.note}</p>}
    </li>
  );
}

export function CareerTimeline() {
  const master = useMasterData();
  const { user } = useUserData();
  const now = toYearMonth(new Date());
  const timeline = useMemo(() => buildTimeline(user, master, now), [user, master, now]);

  const past = timeline.entries.filter((e) => !e.future);
  const future = timeline.entries.filter((e) => e.future);

  return (
    <section aria-labelledby="timeline-heading" className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 id="timeline-heading" className="text-lg font-bold text-slate-900">
        資格・キャリアのタイムライン
      </h2>

      {timeline.entries.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">
          取得年月つきの資格やマイルストーンを登録すると、ここに表示されます。{' '}
          <a href={buildHash('/skills')} className="text-teal-800 underline">
            台帳で登録する
          </a>
        </p>
      ) : (
        <div className="relative mt-4">
          {/* 縦の線 */}
          <span className="absolute bottom-2 left-[11px] top-2 w-0.5 bg-slate-200" aria-hidden="true" />
          {past.length > 0 && (
            <ol className="relative" aria-label="これまで">
              {past.map((e) => (
                <Entry key={e.key} entry={e} />
              ))}
            </ol>
          )}
          {future.length > 0 && (
            <>
              <p className="relative my-3 flex items-center gap-2 pl-8 text-xs font-semibold text-orange-800">
                <span className="h-px flex-1 border-t border-dashed border-orange-300" aria-hidden="true" />
                {formatYearMonth(now)} より先の予定
                <span className="h-px flex-1 border-t border-dashed border-orange-300" aria-hidden="true" />
              </p>
              <ol className="relative" aria-label="これからの予定">
                {future.map((e) => (
                  <Entry key={e.key} entry={e} />
                ))}
              </ol>
            </>
          )}
        </div>
      )}

      {timeline.undatedCertCount > 0 && (
        <p className="mt-3 text-xs text-slate-600">
          年月が未設定の資格が {timeline.undatedCertCount} 件あります（タイムラインには表示していません）。
        </p>
      )}
    </section>
  );
}
