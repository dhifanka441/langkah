import { useState } from 'react'
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { sendLangkahMemo } from '@/features/langkah/data-access/langkah-chain'
import { joinPayload, parseInvite } from '@/features/langkah/data-access/langkah-memo'
import { getDisplayName, saveGroup, setDisplayName } from '@/features/langkah/data-access/langkah-store'
import type { LangkahGroupMeta } from '@/features/langkah/data-access/langkah-types'
import { formatSol } from '@/features/langkah/data-access/use-sol-price'
import { Banner, Card, FieldLabel, palette, PrimaryButton, SecondaryButton, styles as uiStyles } from '@/features/langkah/ui/langkah-ui'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export default function LangkahJoin() {
  const router = useRouter()
  const { client } = useAppCluster()
  const wallet = useMobileWallet()
  const { account, connect } = wallet
  const [cameraPermission, requestCameraPermission] = useCameraPermissions()

  const [invite, setInvite] = useState<LangkahGroupMeta | null>(null)
  const [pasteText, setPasteText] = useState('')
  const [displayName, setDisplayNameState] = useState(getDisplayName())
  const [scanning, setScanning] = useState(false)
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)

  function acceptInviteText(text: string) {
    const parsed = parseInvite(text)
    if (!parsed) {
      setError('That does not look like a Langkah invite. Scan the race QR code or paste the full invite text.')
      return
    }
    setError(undefined)
    setInvite(parsed)
    setScanning(false)
  }

  async function handleJoin() {
    if (!account || !invite) {
      return
    }
    if (!displayName.trim()) {
      setError('Add your display name — it is how friends see you on the board.')
      return
    }
    setJoining(true)
    setError(undefined)
    try {
      await sendLangkahMemo(
        { account, client, getTransactionSigner: wallet.getTransactionSigner },
        invite.board,
        joinPayload(invite, displayName.trim()),
      )
      setDisplayName(displayName.trim())
      saveGroup({ meta: invite, myName: displayName.trim() })
      router.replace({ pathname: '/(langkah)/race', params: { groupId: invite.id } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join the race.')
    } finally {
      setJoining(false)
    }
  }

  return (
    <ScrollView style={{ backgroundColor: palette.bg }} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={styles.content}>
        {!invite ? (
          <>
            {scanning ? (
              <View style={styles.scannerWrap}>
                <CameraView
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={({ data }) => acceptInviteText(data)}
                  style={styles.scanner}
                />
                <SecondaryButton label="Cancel scan" onPress={() => setScanning(false)} />
              </View>
            ) : (
              <PrimaryButton
                label="Scan a race QR code"
                onPress={async () => {
                  if (!cameraPermission?.granted) {
                    const result = await requestCameraPermission()
                    if (!result.granted) {
                      setError('Camera permission is needed to scan a QR code — or paste the invite text below.')
                      return
                    }
                  }
                  setError(undefined)
                  setScanning(true)
                }}
              />
            )}

            <View>
              <FieldLabel>Or paste the invite text</FieldLabel>
              <TextInput
                multiline
                onChangeText={setPasteText}
                placeholder='{"app":"langkah", …}'
                placeholderTextColor={palette.muted}
                style={[uiStyles.input, styles.pasteInput]}
                value={pasteText}
              />
            </View>
            <SecondaryButton label="Read pasted invite" onPress={() => acceptInviteText(pasteText)} />
          </>
        ) : (
          <>
            <Card>
              <Text style={styles.cardLabel}>YOU ARE JOINING</Text>
              <Text style={styles.groupName}>{invite.name}</Text>
              <Text style={styles.cardSub}>
                {invite.startDate} → {invite.endDate} · stake {formatSol(invite.stakeSol)} · hosted by {invite.creatorName || 'the creator'}
              </Text>
              <Text style={styles.cardSub}>
                Joining signs one memo transaction to the race board. Your SOL stays in your wallet — only if you finish
                last do you sign the stake payment at the end.
              </Text>
            </Card>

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

            {account ? (
              <PrimaryButton disabled={joining} label={joining ? 'Joining…' : 'Sign & join the race'} onPress={() => void handleJoin()} />
            ) : (
              <WalletUiConnectButton connect={connect} size="lg">
                Connect Wallet to join
              </WalletUiConnectButton>
            )}
            <SecondaryButton label="Use a different invite" onPress={() => setInvite(null)} />
          </>
        )}

        {error ? <Banner>{error}</Banner> : null}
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
    marginTop: 5,
  },
  content: {
    gap: 16,
    padding: 16,
  },
  groupName: {
    color: palette.ink,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 3,
  },
  pasteInput: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  scanner: {
    borderRadius: 16,
    height: 300,
    overflow: 'hidden',
    width: '100%',
  },
  scannerWrap: {
    gap: 10,
  },
})
