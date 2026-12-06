// データ管理: サンプル読込・JSONエクスポート・JSONインポート・全データ削除

import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useSampleData } from '../state/useSampleData';
import { useUserData } from '../state/UserDataContext';
import { downloadUserDataJson, parseUserDataJson } from '../utils/storage';
import { dangerButton, secondaryButton } from './buttonStyles';

/** インポートを受け付けるファイルサイズの上限 */
const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export const IMPORT_CONFIRM = '現在のデータを、読み込んだファイルの内容で置き換えます。よろしいですか？';
export const CLEAR_CONFIRM = 'すべてのデータを削除します。この操作は元に戻せません。よろしいですか？';

type Message = { kind: 'success' | 'error'; text: string; details: string[] };

export function DataManagementPanel() {
  const { user, dispatch } = useUserData();
  const sample = useSampleData();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<Message | null>(null);

  const handleSample = async (): Promise<void> => {
    setMessage(null);
    await sample.loadSample();
  };

  const handleExport = (): void => {
    downloadUserDataJson(user);
    setMessage({ kind: 'success', text: 'JSON ファイルをダウンロードしました。', details: [] });
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (file.size > MAX_IMPORT_BYTES) {
      setMessage({ kind: 'error', text: 'ファイルが大きすぎます（5MBまで）。', details: [] });
      return;
    }

    let text: string;
    try {
      text = await file.text();
    } catch {
      setMessage({ kind: 'error', text: 'ファイルを読み込めませんでした。', details: [] });
      return;
    }

    const result = parseUserDataJson(text);
    if (!result.ok) {
      setMessage({ kind: 'error', text: `インポートできませんでした: ${result.error}`, details: [] });
      return;
    }
    if (!window.confirm(IMPORT_CONFIRM)) {
      setMessage(null);
      return;
    }
    dispatch({ type: 'data/replace', data: result.data });
    setMessage({
      kind: 'success',
      text:
        result.warnings.length > 0
          ? 'インポートしました。ただし一部の項目は不正だったため除外しました。'
          : 'インポートしました。',
      details: result.warnings,
    });
  };

  const handleClear = (): void => {
    if (!window.confirm(CLEAR_CONFIRM)) return;
    dispatch({ type: 'data/clear' });
    setMessage({ kind: 'success', text: 'すべてのデータを削除しました。', details: [] });
  };

  return (
    <section aria-labelledby="data-management-heading" className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 id="data-management-heading" className="text-lg font-bold text-slate-900">
        データ管理
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        データはこのブラウザ内にのみ保存されます。別のブラウザへ移すときや退避するときは JSON
        エクスポートを使ってください。
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={secondaryButton} onClick={() => void handleSample()} disabled={sample.loading}>
          {sample.loading ? '読み込み中…' : 'サンプルデータ読込'}
        </button>
        <button type="button" className={secondaryButton} onClick={handleExport}>
          JSON エクスポート
        </button>
        <button type="button" className={secondaryButton} onClick={() => fileInputRef.current?.click()}>
          JSON インポート
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="インポートする JSON ファイル"
          onChange={(e) => void handleImport(e)}
        />
        <button type="button" className={dangerButton} onClick={handleClear}>
          全データ削除
        </button>
      </div>

      <div aria-live="polite">
        {sample.error && (
          <p role="alert" className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-800">
            {sample.error}
          </p>
        )}
        {message && (
          <div
            role={message.kind === 'error' ? 'alert' : 'status'}
            className={`mt-3 rounded-md p-3 text-sm ${
              message.kind === 'error' ? 'bg-red-50 text-red-800' : 'bg-teal-50 text-teal-900'
            }`}
          >
            <p>{message.text}</p>
            {message.details.length > 0 && (
              <ul className="mt-1 list-disc pl-5">
                {message.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
