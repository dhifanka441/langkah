import { useCallback, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { getMyGroups, type StoredGroup } from '@/features/langkah/data-access/langkah-store'
import { usePedometerToday } from '@/features/langkah/data-access/use-pedometer-today'
import { formatSteps } from '@/features/langkah/data-access/use-sol-price'
import { isRaceFinished } from '@/features/langkah/data-access/langkah-memo'
import { Banner, Card, palette, PrimaryButton, SecondaryButton } from '@/features/langkah/ui/langkah-ui'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { ellipsify } from '@/features/wallet/util/ellipsify'

export default function LangkahHome() {
  const router = useRouter()
  const wallet = useMobileWallet()
  const { account, connect } = wallet
  const pedometer = usePedometerToday()
  const [groups, setGroups] = useState<StoredGroup[]>([])

  useFocusEffect(
    useCallback(() => {
      setGroups(getMyGroups())
    }, []),
  )

  return (
    <ScrollView style={{ backgroundColor: palette.bg }} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <Text style={styles.wordmark}>LANGKAH</Text>
          <View style={styles.chip}>
            <Text style={styles.chipText}>DEVNET</Text>
          </View>
        </View>
        <Text style={styles.tagline}>A step race with your friends. Most steps wins the pot — paid wallet to wallet.</Text>
      </View>

      <View style={styles.content}>
        <Card>
          <Text style={styles.cardLabel}>YOUR STEPS TODAY</Text>
          {pedometer.status === 'ready' && pedometer.steps !== null ? (
            <>
              <Text style={styles.bigNumber}>{formatSteps(pedometer.steps)}</Text>
              <Text style={styles.cardSub}>Counted live by your phone's step sensor.</Text>
            </>
          ) : pedometer.status === 'unavailable' ? (
            <Text style={styles.cardSub}>This phone does not expose a step sensor, so it cannot race.</Text>
          ) : pedometer.status === 'denied' ? (
            <>
              <Text style={styles.cardSub}>Langkah needs the activity-recognition permission to count your steps.</Text>
              <SecondaryButton label="Allow step counting" onPress={() => void pedometer.refresh()} />
            </>
          ) : (
            <Text style={styles.cardSub}>Reading your step sensor…</Text>
          )}
        </Card>

        {!account ? (
          <WalletUiConnectButton connect={connect} size="lg">
            Connect Wallet
          </WalletUiConnectButton>
        ) : (
          <Card>
            <Text style={styles.cardLabel}>WALLET CONNECTED</Text>
            <Text style={styles.address}>{ellipsify(account.address, 8)}</Text>
            <Text style={styles.cardSub}>All joins, step posts and payments are signed with this wallet via Mobile Wallet Adapter.</Text>
          </Card>
        )}

        <View style={styles.actions}>
          <PrimaryButton label="Create a race" onPress={() => router.push('/(langkah)/create')} />
          <SecondaryButton label="Join a race" onPress={() => router.push('/(langkah)/join')} />
        </View>

        <Text style={styles.sectionTitle}>MY RACES</Text>
        {groups.length === 0 ? (
          <Banner tone="info">
            You are not in a race yet. Create one and invite friends with your QR code, or join a friend's race by scanning theirs.
            Races, steps and payments all live on Solana devnet — no server, no custodian.
          </Banner>
        ) : (
          groups.map((group) => (
            <Pressable
              key={group.meta.id}
              onPress={() => router.push({ pathname: '/(langkah)/race', params: { groupId: group.meta.id } })}
              style={({ pressed }) => [styles.groupRow, pressed && { opacity: 0.8 }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.groupName}>{group.meta.name}</Text>
                <Text style={styles.groupMeta}>
                  {group.meta.startDate} → {group.meta.endDate} · stake {group.meta.stakeSol} SOL · code {group.meta.id}
                </Text>
              </View>
              <Text style={[styles.groupStatus, isRaceFinished(group.meta) && styles.groupStatusDone]}>
                {isRaceFinished(group.meta) ? 'FINISHED' : 'LIVE'}
              </Text>
            </Pressable>
          ))
        )}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  actions: {
    gap: 10,
  },
  address: {
    color: palette.ink,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  bigNumber: {
    color: palette.ink,
    fontSize: 34,
    fontWeight: '800',
    marginTop: 2,
  },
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
    marginTop: 4,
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
  groupMeta: {
    color: palette.muted,
    fontSize: 11,
    marginTop: 3,
  },
  groupName: {
    color: palette.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  groupRow: {
    alignItems: 'center',
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    padding: 13,
  },
  groupStatus: {
    color: palette.emerald,
    fontSize: 11,
    fontWeight: '800',
  },
  groupStatusDone: {
    color: palette.muted,
  },
  hero: {
    backgroundColor: palette.deep,
    padding: 18,
    paddingTop: 30,
  },
  heroTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: palette.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 4,
  },
  tagline: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 10,
  },
  wordmark: {
    color: palette.white,
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
})
