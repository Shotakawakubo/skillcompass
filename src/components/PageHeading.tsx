// 各画面の見出し（画面切り替え時にフォーカスを受け取れるよう tabIndex=-1）

import type { ReactNode } from 'react';

export function PageHeading({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 tabIndex={-1} className="text-2xl font-bold text-slate-900 focus:outline-none">
        {title}
      </h1>
      {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
    </div>
  );
}
