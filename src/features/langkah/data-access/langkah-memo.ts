import type { Address } from '@solana/kit'

import type { LangkahGroupMeta, LangkahMemoPayload } from './langkah-types'

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

/** Random short group code (not a secret — just a group identifier). */
export function generateGroupId(length = 8): string {
  let id = ''
  for (let i = 0; i < length; i++) {
    id += BASE58_ALPHABET[Math.floor(Math.random() * BASE58_ALPHABET.length)]
  }
  return id
}

/** Format a Date as a local YYYY-MM-DD string. */
export function toDateString(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function todayString(): string {
  return toDateString(new Date())
}

/** Add (or subtract) whole days to a YYYY-MM-DD string, returning YYYY-MM-DD. */
export function addDays(dateString: string, days: number): string {
  const [y, m, d] = dateString.split('-').map(Number)
  const date = new Date(y, (m ?? 1) - 1, d ?? 1)
  date.setDate(date.getDate() + days)
  return toDateString(date)
}

export function isDateInRange(date: string, start: string, end: string): boolean {
  return date >= start && date <= end
}

/** A race is finished once today is past its (inclusive) end date. */
export function isRaceFinished(meta: LangkahGroupMeta): boolean {
  return todayString() > meta.endDate
}

export function createPayload(meta: LangkahGroupMeta): LangkahMemoPayload {
  return {
    app: 'langkah',
    v: 1,
    type: 'create',
    group: meta.id,
    name: meta.name,
    stake: meta.stakeSol,
    days: meta.days,
    start: meta.startDate,
    end: meta.endDate,
    creator: meta.creatorName,
  }
}

export function joinPayload(meta: LangkahGroupMeta, displayName: string): LangkahMemoPayload {
  return { app: 'langkah', v: 1, type: 'join', group: meta.id, name: displayName }
}

export function stepsPayload(meta: LangkahGroupMeta, steps: number, date: string): LangkahMemoPayload {
  return { app: 'langkah', v: 1, type: 'steps', group: meta.id, steps, date }
}

export function settlePayload(meta: LangkahGroupMeta, winner: Address): LangkahMemoPayload {
  return { app: 'langkah', v: 1, type: 'settle', group: meta.id, to: winner, amount: meta.stakeSol }
}

/** Parse a memo string into a Langkah payload; returns null for anything else. */
export function parseLangkahMemo(text: string): LangkahMemoPayload | null {
  try {
    const parsed = JSON.parse(text) as LangkahMemoPayload
    if (!parsed || parsed.app !== 'langkah' || parsed.v !== 1) {
      return null
    }
    if (parsed.type === 'create' || parsed.type === 'join' || parsed.type === 'steps' || parsed.type === 'settle') {
      return parsed
    }
    return null
  } catch {
    return null
  }
}

interface LangkahInvite {
  app: 'langkah'
  v: 1
  type: 'invite'
  group: string
  board: string
  name: string
  stake: number
  days: number
  start: string
  end: string
  creator: string
}

/** The QR / paste-invite payload: everything a joining phone needs to find the group. */
export function buildInvite(meta: LangkahGroupMeta): string {
  const invite: LangkahInvite = {
    app: 'langkah',
    v: 1,
    type: 'invite',
    group: meta.id,
    board: meta.board,
    name: meta.name,
    stake: meta.stakeSol,
    days: meta.days,
    start: meta.startDate,
    end: meta.endDate,
    creator: meta.creatorName,
  }
  return JSON.stringify(invite)
}

/** Parse an invite (scanned QR or pasted text) back into group metadata. */
export function parseInvite(text: string): LangkahGroupMeta | null {
  try {
    const parsed = JSON.parse(text.trim()) as LangkahInvite
    if (!parsed || parsed.app !== 'langkah' || parsed.type !== 'invite' || !parsed.group || !parsed.board) {
      return null
    }
    return {
      board: parsed.board as Address,
      creatorName: parsed.creator ?? '',
      days: parsed.days,
      endDate: parsed.end,
      id: parsed.group,
      name: parsed.name,
      stakeSol: parsed.stake,
      startDate: parsed.start,
    }
  } catch {
    return null
  }
}
