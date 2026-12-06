// SkillCompass の Service Worker（ビルド時に vite.config.ts のプラグインが dist/sw.js を生成する）
// 外部への通信はしない。自サイトのファイルだけをキャッシュする。

const CACHE_PREFIX = 'skillcompass-';
const CACHE_NAME = `${CACHE_PREFIX}__CACHE_VERSION__`;
/** アプリシェル・マスタJSON・アイコン（ビルド時に埋め込む） */
const PRECACHE_URLS = __PRECACHE_URLS__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** ネットワークを優先し、成功したらキャッシュを更新。失敗したらキャッシュを返す */
async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(fallbackUrl ?? request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(fallbackUrl ?? request, { ignoreSearch: true });
    if (cached) return cached;
    throw error;
  }
}

/** キャッシュを優先し、なければ取得してキャッシュする（ファイル名にハッシュがつく資産向け） */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // 画面はハッシュルーティングなので、どのURLでもトップのHTMLを返せばよい
    event.respondWith(networkFirst(request, new URL('./', self.registration.scope).href));
    return;
  }
  if (url.pathname.includes('/data/') && url.pathname.endsWith('.json')) {
    // マスタの更新をすぐ反映するため、マスタJSONはネットワーク優先
    event.respondWith(networkFirst(request));
    return;
  }
  event.respondWith(cacheFirst(request));
});
