// サンプルデータの読み込み（現在のデータがあれば確認してから上書き）

import { useCallback, useState } from 'react';
import { loadSampleUserData } from '../utils/masterData';
import { isUserDataEmpty } from '../utils/storage';
import { useUserData } from './UserDataContext';

export interface SampleLoader {
  loadSample: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

export const SAMPLE_OVERWRITE_CONFIRM = '現在のデータをサンプルデータで上書きします。よろしいですか？';

export function useSampleData(): SampleLoader {
  const { user, dispatch } = useUserData();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSample = useCallback(async () => {
    if (!isUserDataEmpty(user) && !window.confirm(SAMPLE_OVERWRITE_CONFIRM)) return;
    setLoading(true);
    setError(null);
    try {
      const data = await loadSampleUserData();
      dispatch({ type: 'data/replace', data });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'サンプルデータを読み込めませんでした');
    } finally {
      setLoading(false);
    }
  }, [user, dispatch]);

  return { loadSample, loading, error };
}
