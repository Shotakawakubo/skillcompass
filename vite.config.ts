import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const ROOT = import.meta.dirname;

/** ディレクトリ以下のファイルを再帰的に列挙する（base からの相対パス、区切りは /） */
function listFiles(dir: string, base: string = dir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full, base) : [relative(base, full).split('\\').join('/')];
  });
}

/**
 * ビルド時に dist/sw.js を生成する。
 * 出力ファイルと public/ の内容から版を決め、アプリシェル・マスタJSON・アイコンを事前キャッシュする。
 */
function serviceWorkerPlugin(): Plugin {
  return {
    name: 'skillcompass-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const publicDir = resolve(ROOT, 'public');
      const publicFiles = listFiles(publicDir);
      const bundleFiles = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'sw.js');
      const urls = [
        ...new Set(['./', './index.html', ...bundleFiles.map((f) => `./${f}`), ...publicFiles.map((f) => `./${f}`)]),
      ];

      const hash = createHash('sha256');
      for (const f of bundleFiles) hash.update(f);
      for (const f of publicFiles) hash.update(f).update(readFileSync(join(publicDir, f)));
      const version = hash.digest('hex').slice(0, 12);

      const source = readFileSync(resolve(ROOT, 'pwa/sw.template.js'), 'utf-8')
        .replace('__CACHE_VERSION__', version)
        .replace('__PRECACHE_URLS__', JSON.stringify(urls, null, 2));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), serviceWorkerPlugin()],
});
