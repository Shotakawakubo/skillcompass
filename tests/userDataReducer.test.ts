import { describe, expect, it } from 'vitest';
import { applyUserDataAction, userDataReducer } from '../src/state/userDataReducer';
import type { UserDataAction } from '../src/state/userDataReducer';
import { createEmptyUserData } from '../src/utils/storage';
import { makeUser } from './helpers';

const AT = '2026-12-06T12:00:00.000Z';

function base() {
  return makeUser({
    skills: [{ skillId: 'aws', level: 2, years: 1, memo: '' }],
    certifications: [{ certId: 'ccna', status: 'studying' }],
    milestones: [{ id: 'm1', date: '2024-04', title: '配属', note: '' }],
    treeOverrides: { n_linux: 'learning' },
  });
}

function apply(action: UserDataAction, state = base()) {
  return applyUserDataAction(state, action, AT);
}

describe('applyUserDataAction', () => {
  it('プロフィールを部分更新し、updatedAt を更新する', () => {
    const next = apply({ type: 'profile/update', patch: { roleLevel: 'senior', targetRoleId: 'sre' } });
    expect(next.profile.roleLevel).toBe('senior');
    expect(next.profile.targetRoleId).toBe('sre');
    expect(next.profile.displayName).toBe('テストユーザー');
    expect(next.updatedAt).toBe(AT);
  });

  it('スキルの追加・更新・削除', () => {
    const added = apply({ type: 'skill/add', skill: { skillId: 'gcp', level: 1, years: 0, memo: '' } });
    expect(added.skills.map((s) => s.skillId)).toEqual(['aws', 'gcp']);

    const updated = apply({ type: 'skill/update', skill: { skillId: 'aws', level: 4, years: 3, memo: '更新' } });
    expect(updated.skills).toEqual([{ skillId: 'aws', level: 4, years: 3, memo: '更新' }]);

    const removed = apply({ type: 'skill/remove', skillId: 'aws' });
    expect(removed.skills).toEqual([]);
  });

  it('登録済みのスキルは重複して追加できない（同じ参照を返す）', () => {
    const state = base();
    expect(applyUserDataAction(state, { type: 'skill/add', skill: { skillId: 'aws', level: 5, years: 9, memo: '' } }, AT)).toBe(state);
  });

  it('存在しない項目の更新・削除は何もしない', () => {
    const state = base();
    const noops: UserDataAction[] = [
      { type: 'skill/update', skill: { skillId: 'none', level: 1, years: 0, memo: '' } },
      { type: 'skill/remove', skillId: 'none' },
      { type: 'certification/update', certification: { certId: 'none', status: 'acquired' } },
      { type: 'certification/remove', certId: 'none' },
      { type: 'milestone/update', milestone: { id: 'none', date: '2024-01', title: 'x', note: '' } },
      { type: 'milestone/remove', id: 'none' },
      { type: 'tree/setOverride', nodeId: 'none', status: null },
      { type: 'tree/setOverride', nodeId: 'n_linux', status: 'learning' },
    ];
    for (const action of noops) {
      expect(applyUserDataAction(state, action, AT), action.type).toBe(state);
    }
  });

  it('資格の追加・更新（置き換え）・削除', () => {
    const added = apply({ type: 'certification/add', certification: { certId: 'nw', status: 'planned', plannedAt: '2027-10' } });
    expect(added.certifications).toHaveLength(2);
    expect(apply({ type: 'certification/add', certification: { certId: 'ccna', status: 'acquired' } }).certifications).toEqual(
      base().certifications,
    );

    const updated = apply({ type: 'certification/update', certification: { certId: 'ccna', status: 'acquired', acquiredAt: '2025-01' } });
    expect(updated.certifications).toEqual([{ certId: 'ccna', status: 'acquired', acquiredAt: '2025-01' }]);

    expect(apply({ type: 'certification/remove', certId: 'ccna' }).certifications).toEqual([]);
  });

  it('マイルストーンの追加・更新・削除', () => {
    const added = apply({ type: 'milestone/add', milestone: { id: 'm2', date: '2025-01', title: '昇格', note: '' } });
    expect(added.milestones.map((m) => m.id)).toEqual(['m1', 'm2']);

    const updated = apply({ type: 'milestone/update', milestone: { id: 'm1', date: '2024-05', title: '配属（変更）', note: 'n' } });
    expect(updated.milestones).toEqual([{ id: 'm1', date: '2024-05', title: '配属（変更）', note: 'n' }]);

    expect(apply({ type: 'milestone/remove', id: 'm1' }).milestones).toEqual([]);
  });

  it('ツリーの手動ステータスを設定・解除する', () => {
    const set = apply({ type: 'tree/setOverride', nodeId: 'k_aws', status: 'acquired' });
    expect(set.treeOverrides).toEqual({ n_linux: 'learning', k_aws: 'acquired' });

    const cleared = apply({ type: 'tree/setOverride', nodeId: 'n_linux', status: null });
    expect(cleared.treeOverrides).toEqual({});
  });

  it('全置換と全削除', () => {
    const other = makeUser({ profile: { displayName: '別人' } });
    const replaced = apply({ type: 'data/replace', data: other });
    expect(replaced.profile.displayName).toBe('別人');
    expect(replaced.updatedAt).toBe(AT);

    expect(apply({ type: 'data/clear' })).toEqual(createEmptyUserData(AT));
  });

  it('元の状態を書き換えない', () => {
    const state = base();
    const snapshot = JSON.stringify(state);
    const actions: UserDataAction[] = [
      { type: 'profile/update', patch: { displayName: 'x' } },
      { type: 'skill/update', skill: { skillId: 'aws', level: 5, years: 5, memo: 'x' } },
      { type: 'certification/update', certification: { certId: 'ccna', status: 'acquired' } },
      { type: 'milestone/remove', id: 'm1' },
      { type: 'tree/setOverride', nodeId: 'n_linux', status: null },
      { type: 'data/clear' },
    ];
    for (const action of actions) applyUserDataAction(state, action, AT);
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('userDataReducer は時刻つきアクションを適用する', () => {
    const next = userDataReducer(base(), { action: { type: 'skill/remove', skillId: 'aws' }, at: AT });
    expect(next.skills).toEqual([]);
    expect(next.updatedAt).toBe(AT);
  });
});
