// マスタデータの読み込みと提供。読み込み中・失敗時はここで画面を出す

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { MasterData } from '../types/skill';
import { loadMasterData } from '../utils/masterData';

type MasterState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'ready'; master: MasterData };

const MasterDataContext = createContext<MasterData | null>(null);

export function MasterDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<MasterState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadMasterData()
      .then((master) => {
        if (!cancelled) setState({ status: 'ready', master });
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setState({ status: 'error', error: e instanceof Error ? e.message : 'マスタデータを読み込めませんでした' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  if (state.status === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6" role="status" aria-live="polite">
        <p className="text-slate-600">データを読み込んでいます…</p>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <div role="alert" className="max-w-md rounded-lg border border-red-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-bold text-red-700">データを読み込めませんでした</h1>
          <p className="mt-2 text-sm text-slate-700">{state.error}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-4 rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            再読み込み
          </button>
        </div>
      </div>
    );
  }

  return <MasterDataContext.Provider value={state.master}>{children}</MasterDataContext.Provider>;
}

export function useMasterData(): MasterData {
  const master = useContext(MasterDataContext);
  if (!master) throw new Error('useMasterData は MasterDataProvider の内側で使ってください');
  return master;
}
