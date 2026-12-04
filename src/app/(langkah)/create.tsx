import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { sendLangkahMemo } from '@/features/langkah/data-access/langkah-chain'
import { addDays, createPayload, generateGroupId, todayString } from '@/features/langkah/data-access/langkah-memo'
import { getDisplayName, saveGroup, setDisplayName } from '@/features/langkah/data-access/langkah-store'
import type { LangkahGroupMeta } from '@/features/langkah/data-access/langkah-types'
import { Banner, FieldLabel, palette, PrimaryButton, styles as uiStyles } from '@/features/langkah/ui/langkah-ui'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

const DAY_OPTIONS = [3, 7, 14]

export default function LangkahCreate() {
  const router = useRouter()
  const { client } = useAppCluster()
  const wallet = useMobileWallet()
  const { account, connect } = wallet

  const [groupName, setGroupName] = useState('')
  const [displayName, setDisplayNameState] = useState(getDisplayName())
  const [stakeText, setStakeText] = useState('0.05')
  const [days, setDays] = useState(7)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)

  async function handleCreate() {
    if (!account) {
      return
    }
    const stakeSol = Number(stakeText.replace(',', '.'))
    if (!groupName.trim()) {
      setError('Give your race a name.')
      return
    }
    if (!displayName.trim()) {
      setError('Add your display name — it is how friends see you on the board.')
      return
    }
    if (!Number.isFinite(stakeSol) || stakeSol <= 0) {
      setError('Stake must be a positive amount of SOL.')
      return
    }
    setCreating(true)
    setError(undefined)
    try {
      const startDate = todayString()
      const meta: LangkahGroupMeta = {
        board: account.address,
        creatorName: displayName.trim(),
        days,
        endDate: addDays(startDate, days - 1),
        id: generateGroupId(),
        name: groupName.trim(),
        stakeSol,
        startDate,
      }
      await sendLangkahMemo(
        { account, client, getTransactionSigner: wallet.getTransactionSigner },
        meta.board,
        createPayload(meta),
      )
      setDisplayName(displayName.trim())
      saveGroup({ meta, myName: displayName.trim() })
      router.replace({ pathname: '/(langkah)/race', params: { groupId: meta.id } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the race.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <ScrollView style={{ backgroundColor: palette.bg }} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={styles.content}>
        <Text style={styles.intro}>
          You become the race board: joins, step posts and payments are recorded as memos to your wallet address, so the
          whole race can be rebuilt from chain data. Creating posts that first memo now.
        </Text>

        <View>
          <FieldLabel>Race name</FieldLabel>
          <TextInput
            onChangeText={setGroupName}
            placeholder="Geng Kantor"
            placeholderTextColor={palette.muted}
            style={uiStyles.input}
            value={groupName}
          />
        </View>

        <View>
          <FieldLabel>Your display name</FieldLabel>
          <TextInput
            onChangeText={setDisplayNameState}
            placeholder="Your name on the board"
            placeholderTextColor={palette.muted}
            style={uiStyles.input}
            value={displayName}
          />
        </View>

        <View>
          <FieldLabel>Stake per walker (SOL, devnet)</FieldLabel>
          <TextInput
            keyboardType="decimal-pad"
            onChangeText={setStakeText}
            placeholder="0.05"
            placeholderTextColor={palette.muted}
            style={uiStyles.input}
            value={stakeText}
          />
        </View>

        <View>
          <FieldLabel>Race length</FieldLabel>
          <View style={styles.chips}>
            {DAY_OPTIONS.map((option) => (
              <Pressable
                key={option}
                onPress={() => setDays(option)}
                style={[styles.chip, days === option && styles.chipActive]}
              >
                <Text style={[styles.chipText, days === option && styles.chipTextActive]}>{option} days</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {error ? <Banner>{error}</Banner> : null}

        {account ? (
          <PrimaryButton disabled={creating} label={creating ? 'Creating…' : 'Create race & post to chain'} onPress={() => void handleCreate()} />
        ) : (
          <WalletUiConnectButton connect={connect} size="lg">
            Connect Wallet to create
          </WalletUiConnectButton>
        )}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  chip: {
    borderColor: palette.border,
    borderRadius: 99,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: palette.deep,
    borderColor: palette.deep,
  },
  chipText: {
    color: palette.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: palette.white,
  },
  chips: {
    flexDirection: 'row',
    gap: 8,
  },
  content: {
    gap: 16,
    padding: 16,
  },
  intro: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 19,
  },
})
