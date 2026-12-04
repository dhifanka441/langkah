import type { Account } from '@wallet-ui/react-native-kit'
import {
  appendTransactionMessageInstruction,
  assertIsTransactionMessageWithSingleSendingSigner,
  compileTransactionMessage,
  createTransactionMessage,
  getBase58Decoder,
  getBase64Decoder,
  getCompiledTransactionMessageEncoder,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signAndSendTransactionMessageWithSigners,
  type Address,
  type Instruction,
  type TransactionMessageBytesBase64,
  type TransactionSendingSigner,
} from '@solana/kit'
import { getAddMemoInstruction } from '@solana-program/memo'
import { getTransferSolInstruction } from '@solana-program/system'

import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'
import { assertCanPayTransactionFee } from '@/features/wallet/util/assert-can-pay-transaction-fee'

import { isDateInRange, parseLangkahMemo } from './langkah-memo'
import type { LangkahBoardEntry, LangkahBoardState, LangkahGroupMeta, LangkahMemoPayload, LangkahStanding } from './langkah-types'

export interface LangkahSendContext {
  account: Account
  client: SolanaClient
  getTransactionSigner: (address: Address, minContextSlot: bigint) => TransactionSendingSigner
}

const MEMO_PROGRAM_ADDRESS = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'
const LAMPORTS_PER_SOL = 1_000_000_000n

/**
 * Shared send path (same construction as the template's memo demo): builds a
 * v0 message with the wallet as fee payer, checks the wallet can pay the fee,
 * then signs & sends through Mobile Wallet Adapter.
 */
async function buildAndSend(
  { account, client, getTransactionSigner }: LangkahSendContext,
  buildInstructions: (signer: TransactionSendingSigner) => Instruction[],
): Promise<string> {
  const {
    context: { slot: minContextSlot },
    value: latestBlockhash,
  } = await client.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
  const transactionSigner = getTransactionSigner(account.address, minContextSlot)
  const instructions = buildInstructions(transactionSigner)
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (transactionMessage) => setTransactionMessageFeePayerSigner(transactionSigner, transactionMessage),
    (transactionMessage) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, transactionMessage),
    (transactionMessage) =>
      instructions.reduce(
        (acc, instruction) => appendTransactionMessageInstruction(instruction, acc) as unknown as typeof acc,
        transactionMessage,
      ),
  )

  assertIsTransactionMessageWithSingleSendingSigner(message)

  const encodedMessage = getCompiledTransactionMessageEncoder().encode(compileTransactionMessage(message))
  const [{ value: balance }, { value: fee }] = await Promise.all([
    client.rpc.getBalance(transactionSigner.address, { commitment: 'confirmed' }).send(),
    client.rpc
      .getFeeForMessage(getBase64Decoder().decode(encodedMessage) as TransactionMessageBytesBase64, {
        commitment: 'confirmed',
      })
      .send(),
  ])

  assertCanPayTransactionFee({ balance, fee })

  const signatureBytes = await signAndSendTransactionMessageWithSigners(message)
  const signature = getBase58Decoder().decode(signatureBytes)
  if (!signature) {
    throw new Error('Transaction submitted but no signature was returned by the wallet adapter.')
  }
  return signature
}

/**
 * Post a Langkah memo so it shows up in the board address's history: the memo
 * instruction carries the payload, and (when the sender is not the board) a
 * zero-lamport transfer to the board makes the board an account of the tx.
 */
export async function sendLangkahMemo(
  context: LangkahSendContext,
  board: Address,
  payload: LangkahMemoPayload,
): Promise<string> {
  return buildAndSend(context, (signer) => {
    const instructions: Instruction[] = []
    if (board !== context.account.address) {
      instructions.push(getTransferSolInstruction({ source: signer, destination: board, amount: 0n }))
    }
    instructions.push(getAddMemoInstruction({ memo: JSON.stringify(payload) }))
    return instructions
  })
}

/**
 * Settlement: transfer the stake to the winner, tag the board (zero-lamport
 * transfer when needed so the payment is visible on the board), and attach a
 * settle memo. Wallet-to-wallet — no custodian anywhere in the flow.
 */
export async function sendStakePayment(
  context: LangkahSendContext,
  meta: LangkahGroupMeta,
  winner: Address,
  settleMemo: LangkahMemoPayload,
): Promise<string> {
  const lamports = BigInt(Math.round(meta.stakeSol * Number(LAMPORTS_PER_SOL)))
  return buildAndSend(context, (signer) => {
    const instructions: Instruction[] = [
      getTransferSolInstruction({ source: signer, destination: winner, amount: lamports }),
    ]
    if (meta.board !== winner && meta.board !== context.account.address) {
      instructions.push(getTransferSolInstruction({ source: signer, destination: meta.board, amount: 0n }))
    }
    instructions.push(getAddMemoInstruction({ memo: JSON.stringify(settleMemo) }))
    return instructions
  })
}

interface ParsedInstructionShape {
  parsed?: unknown
  programId?: string
}

interface ParsedTransactionShape {
  blockTime?: number | null
  transaction: {
    message: {
      accountKeys: { pubkey: string }[]
      instructions: ParsedInstructionShape[]
    }
  }
}

/**
 * Fetch the board address's recent transactions and extract every Langkah
 * memo. Reads go to the public devnet RPC through the app's cluster client.
 */
export async function fetchBoardEntries(
  client: SolanaClient,
  board: Address,
  limit = 100,
): Promise<LangkahBoardEntry[]> {
  const signatures = await client.rpc
    .getSignaturesForAddress(board, { limit })
    .send()
  const usable = signatures.filter((item) => !item.err)
  const entries: LangkahBoardEntry[] = []

  const batchSize = 8
  for (let i = 0; i < usable.length; i += batchSize) {
    const batch = usable.slice(i, i + batchSize)
    await Promise.all(
      batch.map(async (item) => {
        try {
          const tx = (await client.rpc
            .getTransaction(item.signature, {
              commitment: 'confirmed',
              encoding: 'jsonParsed',
              maxSupportedTransactionVersion: 0,
            })
            .send()) as unknown as ParsedTransactionShape | null
          if (!tx) {
            return
          }
          const signer = tx.transaction.message.accountKeys[0]?.pubkey as Address | undefined
          if (!signer) {
            return
          }
          for (const instruction of tx.transaction.message.instructions) {
            if (instruction.programId !== MEMO_PROGRAM_ADDRESS || typeof instruction.parsed !== 'string') {
              continue
            }
            const payload = parseLangkahMemo(instruction.parsed)
            if (payload) {
              entries.push({
                blockTime: tx.blockTime != null ? Number(tx.blockTime) : item.blockTime != null ? Number(item.blockTime) : null,
                payload,
                signature: item.signature,
                signer,
              })
            }
          }
        } catch {
          // A single unreadable transaction must not sink the whole board.
        }
      }),
    )
  }

  entries.sort((a, b) => (a.blockTime ?? 0) - (b.blockTime ?? 0))
  return entries
}

/**
 * Build the standings for one group from its board entries.
 *
 * Steps rule (documented in the README): a steps memo reports the member's
 * cumulative step total *for that date*. For each member and each race date we
 * keep the latest report of that date, and the member's race total is the sum
 * of those per-day values across the race period.
 */
export function buildBoardState(meta: LangkahGroupMeta, entries: LangkahBoardEntry[]): LangkahBoardState {
  const groupEntries = entries.filter((entry) => entry.payload.group === meta.id)

  const names = new Map<Address, string>()
  const creators = new Set<Address>()
  // The creator is always a member, even before their create memo is indexed.
  names.set(meta.board, meta.creatorName || 'Creator')
  creators.add(meta.board)

  for (const entry of groupEntries) {
    if (entry.payload.type === 'create' && entry.signer === meta.board) {
      names.set(entry.signer, entry.payload.creator || names.get(entry.signer) || 'Creator')
    }
    if (entry.payload.type === 'join') {
      names.set(entry.signer, entry.payload.name || names.get(entry.signer) || 'Walker')
    }
  }

  // member -> date -> latest report for that date
  const dailySteps = new Map<Address, Map<string, { blockTime: number; steps: number }>>()
  for (const entry of groupEntries) {
    if (entry.payload.type !== 'steps') {
      continue
    }
    const { date, steps } = entry.payload
    if (!isDateInRange(date, meta.startDate, meta.endDate)) {
      continue
    }
    if (!names.has(entry.signer)) {
      // Steps from a wallet that never joined still count as a walk-in member
      // only if they also posted a join; otherwise ignore the report.
      continue
    }
    const perMember = dailySteps.get(entry.signer) ?? new Map()
    const previous = perMember.get(date)
    const blockTime = entry.blockTime ?? 0
    if (!previous || blockTime >= previous.blockTime) {
      perMember.set(date, { blockTime, steps })
    }
    dailySteps.set(entry.signer, perMember)
  }

  const standings: LangkahStanding[] = [...names.entries()].map(([address, name]) => {
    const perDay = dailySteps.get(address)
    let totalSteps = 0
    let daysPosted = 0
    if (perDay) {
      for (const report of perDay.values()) {
        totalSteps += report.steps
        daysPosted += 1
      }
    }
    return { address, daysPosted, isCreator: creators.has(address), name, totalSteps }
  })

  standings.sort((a, b) => b.totalSteps - a.totalSteps || a.name.localeCompare(b.name) || a.address.localeCompare(b.address))

  const winner = standings.length > 0 ? standings[0] : null
  const payments: Record<string, string> = {}
  if (winner) {
    for (const entry of groupEntries) {
      if (entry.payload.type === 'settle' && entry.payload.to === winner.address && entry.signer !== winner.address) {
        payments[entry.signer] = entry.signature
      }
    }
  }

  return { payments, standings, winner }
}
