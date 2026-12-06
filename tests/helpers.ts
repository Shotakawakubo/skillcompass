import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type {
  CertificationsFile,
  MasterData,
  RolesFile,
  SkillsFile,
  SkillTreeFile,
  UserData,
  UserProfile,
} from '../src/types/skill';

const DATA_DIR = resolve(process.cwd(), 'public', 'data');

export function readDataJson(fileName: string): unknown {
  return JSON.parse(readFileSync(resolve(DATA_DIR, fileName), 'utf-8')) as unknown;
}

/** public/data のマスタを読み込む */
export function loadMaster(): MasterData {
  return {
    skills: readDataJson('skills.json') as SkillsFile,
    certifications: readDataJson('certifications.json') as CertificationsFile,
    roles: readDataJson('roles.json') as RolesFile,
    skillTree: readDataJson('skill-tree.json') as SkillTreeFile,
  };
}

/** テスト用ユーザーを作る */
export function makeUser(
  overrides: Partial<Omit<UserData, 'profile'>> & { profile?: Partial<UserProfile> } = {},
): UserData {
  const { profile, ...rest } = overrides;
  return {
    schemaVersion: 1,
    profile: {
      displayName: 'テストユーザー',
      yearsOfExperience: 5,
      roleLevel: 'middle',
      area: 'tokyo',
      english: 'none',
      targetRoleId: null,
      ...profile,
    },
    skills: [],
    certifications: [],
    milestones: [],
    treeOverrides: {},
    updatedAt: '2026-12-06T00:00:00.000Z',
    ...rest,
  };
}
