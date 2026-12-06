// ハッシュ形式のルーティング（#/, #/skills, #/tree, #/diagnosis）

import { useMemo, useSyncExternalStore } from 'react';

export const ROUTE_PATHS = ['/', '/skills', '/tree', '/diagnosis'] as const;
export type RoutePath = (typeof ROUTE_PATHS)[number];

export interface Route {
  path: RoutePath;
  query: Record<string, string>;
}

function isRoutePath(value: string): value is RoutePath {
  return (ROUTE_PATHS as readonly string[]).includes(value);
}

/** location.hash を解析する。未知のパスはダッシュボード（/）にする */
export function parseHash(hash: string): Route {
  const body = hash.startsWith('#') ? hash.slice(1) : hash;
  const queryIndex = body.indexOf('?');
  const rawPath = queryIndex === -1 ? body : body.slice(0, queryIndex);
  const rawQuery = queryIndex === -1 ? '' : body.slice(queryIndex + 1);

  let path = rawPath === '' ? '/' : rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);

  const query: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(rawQuery)) {
    query[key] = value;
  }

  return { path: isRoutePath(path) ? path : '/', query };
}

/** パスとクエリからハッシュ文字列（#/skills?x=1）を作る */
export function buildHash(path: RoutePath, query: Record<string, string> = {}): string {
  const search = new URLSearchParams(query).toString();
  return `#${path}${search ? `?${search}` : ''}`;
}

/** 画面遷移する */
export function navigate(path: RoutePath, query: Record<string, string> = {}): void {
  window.location.hash = buildHash(path, query);
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function getHashSnapshot(): string {
  return window.location.hash;
}

function getServerSnapshot(): string {
  return '';
}

/** 現在のパスとクエリを返す。hashchange を購読する */
export function useHashRoute(): Route {
  const hash = useSyncExternalStore(subscribe, getHashSnapshot, getServerSnapshot);
  return useMemo(() => parseHash(hash), [hash]);
}
