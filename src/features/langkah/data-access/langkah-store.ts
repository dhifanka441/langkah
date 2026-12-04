import { createMMKV } from 'react-native-mmkv'

import type { LangkahGroupMeta } from './langkah-types'

const storage = createMMKV({ id: 'langkah-app' })

const GROUPS_KEY = 'langkah:my-groups'
const DISPLAY_NAME_KEY = 'langkah:display-name'
const RANK_SNAPSHOT_PREFIX = 'langkah:rank:'

export interface StoredGroup {
  meta: LangkahGroupMeta
  myName: string
}

export function getMyGroups(): StoredGroup[] {
  const raw = storage.getString(GROUPS_KEY)
  if (!raw) {
    return []
  }
  try {
    const parsed = JSON.parse(raw) as StoredGroup[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function getStoredGroup(groupId: string): StoredGroup | undefined {
  return getMyGroups().find((group) => group.meta.id === groupId)
}

/** Insert or replace the group with the same id (one entry per group). */
export function saveGroup(group: StoredGroup) {
  const groups = getMyGroups().filter((item) => item.meta.id !== group.meta.id)
  groups.unshift(group)
  storage.set(GROUPS_KEY, JSON.stringify(groups))
}

export function getDisplayName(): string {
  return storage.getString(DISPLAY_NAME_KEY) ?? ''
}

export function setDisplayName(name: string) {
  storage.set(DISPLAY_NAME_KEY, name)
}

/** Last rank we showed the user for a group — used for the "rank dropped" banner. */
export function getRankSnapshot(groupId: string): number | undefined {
  const value = storage.getNumber(RANK_SNAPSHOT_PREFIX + groupId)
  return typeof value === 'number' ? value : undefined
}

export function setRankSnapshot(groupId: string, rank: number) {
  storage.set(RANK_SNAPSHOT_PREFIX + groupId, rank)
}
