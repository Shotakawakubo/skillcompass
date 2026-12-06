// ユーザーデータの状態管理（Context + useReducer）と localStorage への自動保存

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { UserData } from '../types/skill';
import {
  SAVE_DEBOUNCE_MS,
  createEmptyUserData,
  getBrowserStorage,
  loadUserData,
  saveUserData,
} from '../utils/storage';
import type { StorageLike } from '../utils/storage';
import { userDataReducer } from './userDataReducer';
import type { UserDataAction } from './userDataReducer';

interface UserDataContextValue {
  user: UserData;
  dispatch: (action: UserDataAction) => void;
  /** 起動時に保存データを読めなかったときのメッセージ */
  loadError: string | null;
  /** 起動時の復元で不正な項目を捨てたときのメッセージ */
  loadWarnings: string[];
  /** 直近の保存に失敗したか */
  saveFailed: boolean;
  /** 保存待ちの変更があるか（デバウンス中） */
  savePending: boolean;
  dismissLoadMessages: () => void;
}

const UserDataContext = createContext<UserDataContextValue | null>(null);

interface InitialState {
  user: UserData;
  loadError: string | null;
  loadWarnings: string[];
}

function loadInitialState(storage: StorageLike | null): InitialState {
  const result = loadUserData(storage);
  switch (result.status) {
    case 'loaded':
      return { user: result.data, loadError: null, loadWarnings: result.warnings };
    case 'error':
      return { user: createEmptyUserData(), loadError: result.error, loadWarnings: [] };
    case 'empty':
      return { user: createEmptyUserData(), loadError: null, loadWarnings: [] };
  }
}

export function UserDataProvider({ children }: { children: ReactNode }) {
  const storage = useMemo(() => getBrowserStorage(), []);
  const [initial] = useState(() => loadInitialState(storage));
  const [user, rawDispatch] = useReducer(userDataReducer, initial.user);
  const [loadError, setLoadError] = useState(initial.loadError);
  const [loadWarnings, setLoadWarnings] = useState(initial.loadWarnings);
  const [saveFailed, setSaveFailed] = useState(false);
  // 画面に保存状態を出すため、最後に保存した（または起動時に読み込んだ）データを state でも持つ
  const [savedUser, setSavedUser] = useState<UserData>(initial.user);

  const dispatch = useCallback((action: UserDataAction) => {
    rawDispatch({ action, at: new Date().toISOString() });
  }, []);

  // 自動保存（デバウンス）。起動直後の状態は保存しない（壊れた保存データを上書きしないため）
  const savedRef = useRef<UserData>(initial.user);
  const pendingRef = useRef<UserData | null>(null);

  useEffect(() => {
    if (user === savedRef.current) return;
    pendingRef.current = user;
    const timer = window.setTimeout(() => {
      pendingRef.current = null;
      savedRef.current = user;
      setSaveFailed(!saveUserData(storage, user));
      setSavedUser(user);
    }, SAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [user, storage]);

  // タブを閉じる・移動するときに保存待ちのデータを書き込む
  useEffect(() => {
    const flush = (): void => {
      if (pendingRef.current) {
        saveUserData(storage, pendingRef.current);
        savedRef.current = pendingRef.current;
        pendingRef.current = null;
      }
    };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [storage]);

  const dismissLoadMessages = useCallback(() => {
    setLoadError(null);
    setLoadWarnings([]);
  }, []);

  const savePending = user !== savedUser;
  const value = useMemo<UserDataContextValue>(
    () => ({ user, dispatch, loadError, loadWarnings, saveFailed, savePending, dismissLoadMessages }),
    [user, dispatch, loadError, loadWarnings, saveFailed, savePending, dismissLoadMessages],
  );

  return <UserDataContext.Provider value={value}>{children}</UserDataContext.Provider>;
}

export function useUserData(): UserDataContextValue {
  const ctx = useContext(UserDataContext);
  if (!ctx) throw new Error('useUserData は UserDataProvider の内側で使ってください');
  return ctx;
}
