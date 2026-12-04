import { useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import QRCode from 'react-native-qrcode-svg'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import {
  buildBoardState,
  fetchBoardEntries,
  sendLangkahMemo,
  sendStakePayment,
  type LangkahSendContext,
} from '@/features/langkah/data-access/langkah-chain'
import { buildInvite, isRaceFinished, settlePayload, stepsPayload, todayString } from '@/features/langkah/data-access/langkah-memo'
import { getRankSnapshot, getStoredGroup, setRankSnapshot } from '@/features/langkah/data-access/langkah-store'
import { usePedometerToday } from '@/features/langkah/data-access/use-pedometer-today'
import { formatSol, useSolPrice } from '@/features/langkah/data-access/use-sol-price'
import { Banner, Card, palette, PotCard, PrimaryButton, SecondaryButton, StandingRow } from '@/features/langkah/ui/langkah-ui'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export default function LangkahRace() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>()
  const { client } = useAppCluster()
  const wallet = useMobileWallet()
  const { account, connect } = wallet
  const queryClient = useQueryClient()
  const pedometer = usePedometerToday()
  const price = useSolPrice()

  const stored = groupId ? getStoredGroup(groupId) : undefined
  const meta = stored?.meta
  const [posting, setPosting] = useState(false)
  const [paying, setPaying] = useState(false)
  const [actionError, setActionError] = useState<string | undefined>(undefined)
  const [lastSignature, setLastSignature] = useState<string | undefined>(undefined)
  const [paidSignature, setPaidSignature] = useState<string | undefined>(undefined)
  const [rankBanner, setRankBanner] = useState<string | undefined>(undefined)

  const boardQuery = useQuery({
    enabled: !!meta,
    queryFn: () => fetchBoardEntries(client, meta!.board),
    queryKey: ['langkah', 'board', meta?.board, meta?.id],
    staleTime: 20_000,
  })

  const boardState = useMemo(
    () => (meta && boardQuery.data ? buildBoardState(meta, boardQuery.data) : null),
    [meta, boardQuery.data],
  )

  const myAddress = account?.address
  const myRank = useMemo(() => {
    if (!boardState || !myAddress) {
      return undefined
    }
    const index = boardState.standings.findIndex((standing) => standing.address === myAddress)
    return index >= 0 ? index + 1 : undefined
  }, [boardState, myAddress])

  // Rank-drop banner: compare against the last rank we showed for this group.
  useEffect(() => {
    if (!meta || !myRank) {
      return
    }
    const previous = getRankSnapshot(meta.id)
    if (previous !== undefined && myRank > previous) {
      setRankBanner(`You dropped to #${myRank} (you were #${previous}). One good walk can take it back.`)
    }
    setRankSnapshot(meta.id, myRank)
  }, [meta, myRank])

  if (!meta) {
    return (
      <View style={styles.content}>
        <Banner>This race is not stored on this phone. Join it again from an invite to see it here.</Banner>
      </View>
    )
  }

  const finished = isRaceFinished(meta)
  const winner = boardState?.winner ?? null
  const maxSteps = boardState?.standings[0]?.totalSteps ?? 0
  const iAmWinner = !!winner && !!myAddress && winner.address === myAddress
  const chainPaidSignature = myAddress ? boardState?.payments[myAddress] : undefined
  const alreadyPaid = !!chainPaidSignature || !!paidSignature

  const sendContext: LangkahSendContext | null = account
    ? { account, client, getTransactionSigner: wallet.getTransactionSigner }
    : null

  async function handlePostSteps() {
    if (!sendContext || pedometer.steps === null) {
      return
    }
    setPosting(true)
    setActionError(undefined)
    try {
      const signature = await sendLangkahMemo(sendContext, meta!.board, stepsPayload(meta!, pedometer.steps, todayString()))
      setLastSignature(signature)
      await queryClient.invalidateQueries({ queryKey: ['langkah', 'board', meta!.board, meta!.id] })
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not post your steps.')
    } finally {
      setPosting(false)
    }
  }

  async function handlePayStake() {
    if (!sendContext || !winner) {
      return
    }
    setPaying(true)
    setActionError(undefined)
    try {
      const signature = await sendStakePayment(sendContext, meta!, winner.address, settlePayload(meta!, winner.address))
      setPaidSignature(signature)
      await queryClient.invalidateQueries({ queryKey: ['langkah', 'board', meta!.board, meta!.id] })
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not send the stake payment.')
    } finally {
      setPaying(false)
    }
  }

  return (
    <ScrollView style={{ backgroundColor: palette.bg }} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <Text style={styles.heroTitle}>{meta.name}</Text>
          <View style={styles.chip}>
            <Text style={styles.chipText}>{finished ? 'FINISHED' : 'DEVNET'}</Text>
          </View>
        </View>
        <Text style={styles.heroSub}>
          {meta.startDate} → {meta.endDate} · stake {formatSol(meta.stakeSol)} · code {meta.id}
        </Text>
        <PotCard memberCount={boardState?.standings.length ?? 1} meta={meta} price={price.data} />
        {price.isError ? <Text style={styles.heroNote}>CoinGecko price unavailable right now — pot shown again after the next successful fetch.</Text> : null}
      </View>

      <View style={styles.content}>
        {rankBanner ? <Banner>{rankBanner}</Banner> : null}
        {actionError ? <Banner>{actionError}</Banner> : null}

        <Card>
          <Text style={styles.cardLabel}>YOUR STEPS TODAY</Text>
          {pedometer.status === 'ready' && pedometer.steps !== null ? (
            <Text style={styles.todaySteps}>
              {pedometer.steps.toLocaleString('en-US')} <Text style={styles.todayStepsUnit}>steps</Text>
            </Text>
          ) : (
            <Text style={styles.cardSub}>
              {pedometer.status === 'unavailable'
                ? 'No step sensor on this phone.'
                : pedometer.status === 'denied'
                  ? 'Step permission is off — allow activity recognition to post steps.'
                  : 'Reading your step sensor…'}
            </Text>
          )}
          {!finished ? (
            account ? (
              <PrimaryButton
                disabled={posting || pedometer.steps === null}
                label={posting ? 'Posting…' : "Post today's steps"}
                onPress={() => void handlePostSteps()}
              />
            ) : (
              <WalletUiConnectButton connect={connect} size="lg">
                Connect Wallet
              </WalletUiConnectButton>
            )
          ) : null}
          {lastSignature ? <Text style={styles.sig}>Posted · tx {lastSignature.slice(0, 16)}…</Text> : null}
        </Card>

        <View style={styles.standingsHeader}>
          <Text style={styles.sectionTitle}>{finished ? 'FINAL STANDINGS' : 'LIVE STANDINGS'}</Text>
          <SecondaryButton label={boardQuery.isFetching ? 'Syncing…' : 'Sync'} onPress={() => void boardQuery.refetch()} />
        </View>

        {boardQuery.isLoading ? (
          <Text style={styles.cardSub}>Reading the race board from Solana devnet…</Text>
        ) : boardQuery.isError ? (
          <Banner>The board could not be read from devnet. Check the connection and tap Sync.</Banner>
        ) : boardState && boardState.standings.length > 0 ? (
          <View style={{ gap: 8 }}>
            {boardState.standings.map((standing, index) => (
              <StandingRow
                isYou={!!myAddress && standing.address === myAddress}
                key={standing.address}
                maxSteps={maxSteps}
                rank={index + 1}
                standing={standing}
              />
            ))}
          </View>
        ) : (
          <Banner tone="info">No walkers on the board yet. Share the invite below — joins and step posts appear here from chain data.</Banner>
        )}

        {myRank && !finished ? (
          <Banner tone="info">
            You are #{myRank} of {boardState?.standings.length ?? 1}.{' '}
            {myRank > 1 && boardState
              ? `${(boardState.standings[0].totalSteps - (boardState.standings.find((s) => s.address === myAddress)?.totalSteps ?? 0)).toLocaleString('en-US')} steps behind the leader.`
              : 'You are leading this race.'}
          </Banner>
        ) : null}

        {finished && winner ? (
          <Card>
            <Text style={styles.cardLabel}>SETTLEMENT</Text>
            <Text style={styles.winnerLine}>
              {winner.name} wins the week with {winner.totalSteps.toLocaleString('en-US')} steps.
            </Text>
            {!account ? (
              <WalletUiConnectButton connect={connect} size="lg">
                Connect Wallet
              </WalletUiConnectButton>
            ) : iAmWinner ? (
              <>
                <Banner tone="info">You won — the other walkers pay their {formatSol(meta.stakeSol)} stake straight to your wallet.</Banner>
                {boardState && Object.keys(boardState.payments).length > 0 ? (
                  <Text style={styles.cardSub}>
                    Paid so far: {Object.keys(boardState.payments).length} of {boardState.standings.length - 1} walkers.
                  </Text>
                ) : (
                  <Text style={styles.cardSub}>No stake payments received yet.</Text>
                )}
              </>
            ) : alreadyPaid ? (
              <Banner tone="info">Stake paid to {winner.name}. Tx {(paidSignature ?? chainPaidSignature ?? '').slice(0, 16)}…</Banner>
            ) : (
              <>
                <PrimaryButton
                  disabled={paying}
                  label={paying ? 'Sending…' : `Sign & pay stake · ${formatSol(meta.stakeSol)}`}
                  onPress={() => void handlePayStake()}
                />
                <Text style={styles.cardSub}>No custodian — the payment goes wallet to wallet on devnet.</Text>
              </>
            )}
          </Card>
        ) : null}

        <Card>
          <Text style={styles.cardLabel}>INVITE FRIENDS</Text>
          <Text style={styles.cardSub}>Friends scan this code (or paste the invite text) in Langkah to join this race.</Text>
          <View style={styles.qrWrap}>
            <QRCode color={palette.ink} size={180} value={buildInvite(meta)} />
          </View>
          <Text selectable style={styles.inviteText}>
            {buildInvite(meta)}
          </Text>
        </Card>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  cardLabel: {
    color: palette.muted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  cardSub: {
    color: palette.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 6,
  },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  chipText: {
    color: palette.white,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  content: {
    gap: 14,
    padding: 16,
  },
  hero: {
    backgroundColor: palette.deep,
    padding: 18,
    paddingTop: 16,
  },
  heroNote: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    marginTop: 6,
  },
  heroSub: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    marginTop: 4,
  },
  heroTitle: {
    color: palette.white,
    fontSize: 18,
    fontWeight: '800',
  },
  heroTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  inviteText: {
    color: palette.muted,
    fontSize: 9,
    marginTop: 10,
  },
  qrWrap: {
    alignItems: 'center',
    marginTop: 12,
  },
  sectionTitle: {
    color: palette.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  sig: {
    color: palette.muted,
    fontSize: 11,
    marginTop: 8,
  },
  standingsHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  todaySteps: {
    color: palette.ink,
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 10,
    marginTop: 2,
  },
  todayStepsUnit: {
    fontSize: 14,
    fontWeight: '600',
  },
  winnerLine: {
    color: palette.ink,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 21,
    marginBottom: 10,
    marginTop: 4,
  },
})
