// ファイルのダウンロードと画像変換（ブラウザ専用）

/** Blob をファイルとしてダウンロードさせる */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** SVG 文字列を PNG にする（scale 倍の解像度） */
export async function svgToPng(svg: string, width: number, height: number, scale = 2): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('SVG を画像として読み込めませんでした'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas を使えません');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG を作れませんでした'))), 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 日付つきのファイル名（prefix-YYYYMMDD.ext） */
export function datedFileName(prefix: string, ext: string, date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${prefix}-${y}${m}${d}.${ext}`;
}

/** 画像を共有した結果 */
export type ShareImageResult = 'shared' | 'copied' | 'downloaded' | 'cancelled';

/**
 * 画像を共有する。
 * 1. 端末の共有メニュー（Web Share API）が使えればそれを開く
 * 2. 使えなければ画像をクリップボードにコピーする
 * 3. どちらもできなければダウンロードする
 * 画像はこの端末の外へは、ユーザーが選んだ共有先にしか渡らない。
 */
export async function shareImage(blob: Blob, fileName: string, title: string): Promise<ShareImageResult> {
  const file = new File([blob], fileName, { type: blob.type });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      // 操作から時間がたって共有を拒否されたときなどは、下の方法に切り替える
    }
  }
  if (typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function' && blob.type === 'image/png') {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return 'copied';
    } catch {
      // コピーできない環境ではダウンロードする
    }
  }
  downloadBlob(blob, fileName);
  return 'downloaded';
}
