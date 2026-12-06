import { describe, expect, it } from 'vitest';
import { MasterDataError, loadMasterData, loadSampleUserData } from '../src/utils/masterData';
import type { FetchLike } from '../src/utils/masterData';
import { loadMaster, readDataJson } from './helpers';

/** public/data を返す偽の fetch（呼ばれたURLを記録する） */
function fileFetch(overrides: Record<string, unknown> = {}, failing: string[] = []) {
  const calls: string[] = [];
  const fetchFn: FetchLike = async (url) => {
    calls.push(url);
    const fileName = url.slice(url.lastIndexOf('/') + 1);
    if (failing.includes(fileName)) return { ok: false, status: 404, json: async () => null };
    const body = fileName in overrides ? overrides[fileName] : readDataJson(fileName);
    return { ok: true, status: 200, json: async () => body };
  };
  return { fetchFn, calls };
}

describe('loadMasterData', () => {
  it('4ファイルを取得して MasterData を返す', async () => {
    const { fetchFn, calls } = fileFetch();
    const master = await loadMasterData('./', fetchFn);
    expect(master).toEqual(loadMaster());
    expect(calls.sort()).toEqual(
      ['./data/certifications.json', './data/roles.json', './data/skill-tree.json', './data/skills.json'].sort(),
    );
  });

  it('BASE_URL の末尾にスラッシュがなくても正しいURLにする', async () => {
    const { fetchFn, calls } = fileFetch();
    await loadMasterData('/skillcompass', fetchFn);
    expect(calls).toContain('/skillcompass/data/skills.json');
  });

  it('取得に失敗したらファイル名つきのエラーにする', async () => {
    const { fetchFn } = fileFetch({}, ['roles.json']);
    await expect(loadMasterData('./', fetchFn)).rejects.toThrow(/roles\.json.*HTTP 404/);
  });

  it('ネットワークエラーも MasterDataError にする', async () => {
    const fetchFn: FetchLike = async () => {
      throw new TypeError('Failed to fetch');
    };
    await expect(loadMasterData('./', fetchFn)).rejects.toBeInstanceOf(MasterDataError);
  });

  it('形式が違うファイルはエラーにする', async () => {
    const { fetchFn } = fileFetch({ 'skill-tree.json': { meta: {}, tracks: [] } });
    await expect(loadMasterData('./', fetchFn)).rejects.toThrow(/skill-tree\.json.*nodes/);
  });
});

describe('loadSampleUserData', () => {
  it('サンプルデータを検証して返す（updatedAt は読込時刻）', async () => {
    const { fetchFn } = fileFetch();
    const data = await loadSampleUserData('./', fetchFn, '2026-12-06T00:00:00.000Z');
    expect(data.skills.length).toBeGreaterThan(0);
    expect(data.updatedAt).toBe('2026-12-06T00:00:00.000Z');
  });

  it('サンプルデータが不正ならエラーにする', async () => {
    const { fetchFn } = fileFetch({ 'sample-user.json': { schemaVersion: 0 } });
    await expect(loadSampleUserData('./', fetchFn)).rejects.toBeInstanceOf(MasterDataError);
  });
});
