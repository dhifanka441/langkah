import type { Address } from '@solana/kit'

/**
 * Langkah group metadata. The creator's wallet address doubles as the group's
 * "board address": every group event (create / join / steps / settle) is a
 * Solana Memo transaction that also references the board address, so the whole
 * race can be reconstructed from the board address's transaction history.
 */
export interface LangkahGroupMeta {
  /** Creator wallet address = board address. */
  board: Address
  /** Creator's display name. */
  creatorName: string
  /** Race length in days (startDate..endDate inclusive). */
  days: number
  /** Last race day, inclusive — YYYY-MM-DD (local). */
  endDate: string
  /** Short base58 group code. */
  id: string
  /** Group display name. */
  name: string
  /** Stake per member, in SOL. */
  stakeSol: number
  /** First race day — YYYY-MM-DD (local). */
  startDate: string
}

export type LangkahMemoPayload =
  | {
      app: 'langkah'
      v: 1
      type: 'create'
      group: string
      name: string
      stake: number
      days: number
      start: string
      end: string
      creator: string
    }
  | { app: 'langkah'; v: 1; type: 'join'; group: string; name: string }
  | { app: 'langkah'; v: 1; type: 'steps'; group: string; steps: number; date: string }
  | { app: 'langkah'; v: 1; type: 'settle'; group: string; to: string; amount: number }

export interface LangkahBoardEntry {
  blockTime: number | null
  payload: LangkahMemoPayload
  signature: string
  signer: Address
}

export interface LangkahStanding {
  address: Address
  daysPosted: number
  isCreator: boolean
  name: string
  totalSteps: number
}

export interface LangkahBoardState {
  /** payer address -> settle tx signature (payments toward the current winner). */
  payments: Record<string, string>
  standings: LangkahStanding[]
  winner: LangkahStanding | null
}
