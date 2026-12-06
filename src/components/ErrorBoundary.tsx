// 描画中の予期しないエラーでアプリ全体が真っ白にならないようにする

import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('SkillCompass: 画面の表示中にエラーが発生しました', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <div role="alert" className="max-w-md rounded-lg border border-red-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-bold text-red-700">画面を表示できませんでした</h1>
          <p className="mt-2 text-sm text-slate-700">
            予期しないエラーが発生しました。ページを再読み込みしてください。保存済みのデータは消えていません。
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            再読み込み
          </button>
        </div>
      </div>
    );
  }
}
