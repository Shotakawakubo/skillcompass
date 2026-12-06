// 共通レイアウト: ヘッダー（4画面へのナビゲーション）・通知・フッター

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { PRIVACY_NOTE } from '../constants/labels';
import { useUserData } from '../state/UserDataContext';
import { buildHash } from '../utils/router';
import { SaveStatus } from './SaveStatus';
import type { RoutePath } from '../utils/router';

export const NAV_ITEMS: readonly { path: RoutePath; label: string; title: string }[] = [
  { path: '/', label: 'ダッシュボード', title: 'ダッシュボード' },
  { path: '/skills', label: 'スキル台帳', title: 'マイスキル台帳' },
  { path: '/tree', label: 'スキルツリー', title: 'スキルツリー' },
  { path: '/diagnosis', label: '診断', title: '適正年収・職種チェッカー' },
];

function Notices() {
  const { loadError, loadWarnings, saveFailed, dismissLoadMessages } = useUserData();
  if (!loadError && loadWarnings.length === 0 && !saveFailed) return null;

  return (
    <div className="mx-auto mt-4 w-full max-w-5xl space-y-2 px-4">
      {loadError && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <p>{loadError}</p>
          <p className="mt-1">空のデータで起動しました。保存データは編集するまで上書きされません。</p>
        </div>
      )}
      {loadWarnings.length > 0 && (
        <div role="status" className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p>保存データの一部が不正だったため、次の項目を除外して読み込みました。</p>
          <ul className="mt-1 list-disc pl-5">
            {loadWarnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}
      {(loadError || loadWarnings.length > 0) && (
        <button
          type="button"
          onClick={dismissLoadMessages}
          className="text-sm text-slate-700 underline hover:text-slate-900"
        >
          このお知らせを閉じる
        </button>
      )}
      {saveFailed && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          データを保存できませんでした。ブラウザの設定（プライベートモードや容量制限）を確認し、必要なら JSON
          エクスポートで退避してください。
        </div>
      )}
    </div>
  );
}

export function Layout({ current, children }: { current: RoutePath; children: ReactNode }) {
  const mainRef = useRef<HTMLElement>(null);
  const isFirstRender = useRef(true);

  // 画面が切り替わったらタイトルを更新し、見出しへフォーカスを移す（スクリーンリーダー向け）
  useEffect(() => {
    const item = NAV_ITEMS.find((n) => n.path === current);
    document.title = item ? `${item.title} | SkillCompass` : 'SkillCompass';
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    mainRef.current?.querySelector<HTMLElement>('h1')?.focus();
    window.scrollTo(0, 0);
  }, [current]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          mainRef.current?.querySelector<HTMLElement>('h1')?.focus();
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:shadow"
      >
        本文へ移動
      </a>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-3">
            <a href={buildHash('/')} className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <span aria-hidden="true" className="text-teal-700">
                ◎
              </span>
              SkillCompass
            </a>
            <SaveStatus />
          </div>
          <nav aria-label="メインナビゲーション" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <ul className="flex gap-1 whitespace-nowrap">
              {NAV_ITEMS.map((item) => {
                const active = item.path === current;
                return (
                  <li key={item.path}>
                    <a
                      href={buildHash(item.path)}
                      aria-current={active ? 'page' : undefined}
                      className={
                        active
                          ? 'block rounded-md bg-teal-700 px-3 py-2 text-sm font-semibold text-white'
                          : 'block rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      }
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </header>

      <Notices />

      <main id="main" ref={mainRef} className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-5xl px-4 py-4 text-xs leading-relaxed text-slate-600">
          <p>{PRIVACY_NOTE}</p>
          <p>年収・係数・資格の評価は一般的な公開情報の傾向をもとにした推定値です。</p>
        </div>
      </footer>
    </div>
  );
}
