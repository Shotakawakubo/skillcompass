// 保存状態の表示（保存中／保存済み＋時刻／保存失敗）。データはこのブラウザの localStorage に自動保存される

import { useUserData } from '../state/UserDataContext';
import { isUserDataEmpty } from '../utils/storage';

/** ISO 8601 を「12/6 15:42」の形にする（ローカル時刻） */
export function formatSavedAt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function SaveStatus() {
  const { user, saveFailed, savePending } = useUserData();

  let content: { text: string; className: string; icon: string } | null = null;
  if (saveFailed) {
    content = { icon: '⚠', text: '保存できませんでした', className: 'text-red-700' };
  } else if (savePending) {
    content = { icon: '…', text: '保存中', className: 'text-slate-600' };
  } else if (!isUserDataEmpty(user)) {
    const at = formatSavedAt(user.updatedAt);
    content = { icon: '✓', text: `保存済み${at ? `（${at}）` : ''}`, className: 'text-teal-800' };
  }

  return (
    <p
      role="status"
      className={`text-xs font-medium whitespace-nowrap ${content?.className ?? ''}`}
      title="データはこのブラウザ内に自動で保存されます"
    >
      {content && (
        <>
          <span aria-hidden="true">{content.icon} </span>
          {content.text}
          <span className="sr-only">（このブラウザ内に自動保存）</span>
        </>
      )}
    </p>
  );
}
