// ラベル・ヒント・エラー表示つきの入力欄の枠

import type { ReactNode } from 'react';
import { errorClass, hintClass, labelClass } from './formStyles';

interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string | undefined;
  /** aria-describedby に渡すIDを受け取って入力欄を描画する */
  children: (describedBy: string | undefined) => ReactNode;
}

export function FormField({ id, label, required = false, hint, error, children }: FormFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
        {required && <span className="ml-1 text-xs text-red-700">（必須）</span>}
      </label>
      {children(describedBy)}
      {hint && (
        <p id={hintId} className={hintClass}>
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className={errorClass}>
          {error}
        </p>
      )}
    </div>
  );
}
