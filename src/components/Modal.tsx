// モーダルダイアログ（ネイティブの <dialog> を使い、フォーカスの閉じ込めと Esc で閉じる動作をブラウザに任せる）

import { useEffect, useId, useRef } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { primaryButton, secondaryButton } from './buttonStyles';

interface ModalProps {
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel: string;
  children: ReactNode;
}

/** 開いている間だけ描画する（親で条件付きレンダリングする）フォーム用モーダル */
export function FormModal({ title, onClose, onSubmit, submitLabel, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
      previouslyFocused?.focus();
    };
  }, []);

  const handleSubmit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // 背景（dialog 要素そのもの）のクリックで閉じる
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-lg bg-white p-0 shadow-xl backdrop:bg-slate-900/50"
    >
      <form onSubmit={handleSubmit} noValidate className="flex max-h-[85dvh] flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 id={titleId} className="text-lg font-bold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="rounded p-1 text-xl leading-none text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            ×
          </button>
        </div>
        <div className="space-y-4 overflow-y-auto px-5 py-4">{children}</div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button type="button" className={secondaryButton} onClick={onClose}>
            キャンセル
          </button>
          <button type="submit" className={primaryButton}>
            {submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
