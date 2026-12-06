// ユーザーデータの操作（純粋関数）。
// 時刻は呼び出し側から渡し、reducer 自体は副作用を持たない。

import type {
  Milestone,
  TreeOverride,
  UserCertification,
  UserData,
  UserProfile,
  UserSkill,
} from '../types/skill';
import { createEmptyUserData } from '../utils/storage';

export type UserDataAction =
  | { type: 'profile/update'; patch: Partial<UserProfile> }
  | { type: 'skill/add'; skill: UserSkill }
  | { type: 'skill/update'; skill: UserSkill }
  | { type: 'skill/remove'; skillId: string }
  | { type: 'certification/add'; certification: UserCertification }
  | { type: 'certification/update'; certification: UserCertification }
  | { type: 'certification/remove'; certId: string }
  | { type: 'milestone/add'; milestone: Milestone }
  | { type: 'milestone/update'; milestone: Milestone }
  | { type: 'milestone/remove'; id: string }
  | { type: 'tree/setOverride'; nodeId: string; status: TreeOverride | null }
  | { type: 'data/replace'; data: UserData }
  | { type: 'data/clear' };

/** useReducer に渡す、時刻つきのアクション */
export interface TimedAction {
  action: UserDataAction;
  /** ISO 8601 */
  at: string;
}

function touch(state: UserData, patch: Partial<UserData>, at: string): UserData {
  return { ...state, ...patch, updatedAt: at };
}

/**
 * アクションを適用した新しい状態を返す。
 * 変化がない操作（重複追加・存在しない項目の更新や削除）は同じ参照を返す。
 */
export function applyUserDataAction(state: UserData, action: UserDataAction, at: string): UserData {
  switch (action.type) {
    case 'profile/update':
      return touch(state, { profile: { ...state.profile, ...action.patch } }, at);

    case 'skill/add':
      if (state.skills.some((s) => s.skillId === action.skill.skillId)) return state;
      return touch(state, { skills: [...state.skills, { ...action.skill }] }, at);

    case 'skill/update': {
      if (!state.skills.some((s) => s.skillId === action.skill.skillId)) return state;
      const skills = state.skills.map((s) => (s.skillId === action.skill.skillId ? { ...action.skill } : s));
      return touch(state, { skills }, at);
    }

    case 'skill/remove': {
      const skills = state.skills.filter((s) => s.skillId !== action.skillId);
      return skills.length === state.skills.length ? state : touch(state, { skills }, at);
    }

    case 'certification/add':
      if (state.certifications.some((c) => c.certId === action.certification.certId)) return state;
      return touch(state, { certifications: [...state.certifications, { ...action.certification }] }, at);

    case 'certification/update': {
      const id = action.certification.certId;
      if (!state.certifications.some((c) => c.certId === id)) return state;
      const certifications = state.certifications.map((c) => (c.certId === id ? { ...action.certification } : c));
      return touch(state, { certifications }, at);
    }

    case 'certification/remove': {
      const certifications = state.certifications.filter((c) => c.certId !== action.certId);
      return certifications.length === state.certifications.length ? state : touch(state, { certifications }, at);
    }

    case 'milestone/add':
      if (state.milestones.some((m) => m.id === action.milestone.id)) return state;
      return touch(state, { milestones: [...state.milestones, { ...action.milestone }] }, at);

    case 'milestone/update': {
      const id = action.milestone.id;
      if (!state.milestones.some((m) => m.id === id)) return state;
      const milestones = state.milestones.map((m) => (m.id === id ? { ...action.milestone } : m));
      return touch(state, { milestones }, at);
    }

    case 'milestone/remove': {
      const milestones = state.milestones.filter((m) => m.id !== action.id);
      return milestones.length === state.milestones.length ? state : touch(state, { milestones }, at);
    }

    case 'tree/setOverride': {
      const current = state.treeOverrides[action.nodeId];
      if (action.status === null) {
        if (current === undefined) return state;
        const treeOverrides = { ...state.treeOverrides };
        delete treeOverrides[action.nodeId];
        return touch(state, { treeOverrides }, at);
      }
      if (current === action.status) return state;
      return touch(state, { treeOverrides: { ...state.treeOverrides, [action.nodeId]: action.status } }, at);
    }

    case 'data/replace':
      return { ...action.data, updatedAt: at };

    case 'data/clear':
      return createEmptyUserData(at);
  }
}

/** useReducer 用のラッパー */
export function userDataReducer(state: UserData, { action, at }: TimedAction): UserData {
  return applyUserDataAction(state, action, at);
}
