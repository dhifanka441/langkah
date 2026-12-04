import type { PropsWithChildren, ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import type { LangkahGroupMeta, LangkahStanding } from '../data-access/langkah-types'
import { formatIdr, formatSol, formatSteps, type SolPrice } from '../data-access/use-sol-price'

export const palette = {
  bg: '#F6F8F7',
  border: '#EAECF0',
  deep: '#064E3B',
  emerald: '#0E9F6E',
  ink: '#101828',
  muted: '#667085',
  softBorder: '#A6F4C5',
  softGreen: '#ECFDF5',
  track: '#EAECF0',
  warnBg: '#FFFAEB',
  warnBorder: '#FEDF89',
  warnText: '#93370D',
  white: '#FFFFFF',
}

export function LangkahScreen({ children }: PropsWithChildren) {
  return (
    <View style={styles.screen}>
      <View style={styles.content}>{children}</View>
    </View>
  )
}

export function Card({ children, style }: PropsWithChildren<{ style?: object }>) {
  return <View style={[styles.card, style]}>{children}</View>
}

export function PrimaryButton({
  disabled,
  label,
  onPress,
}: {
  disabled?: boolean
  label: string
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.primaryButton, disabled && styles.buttonDisabled, pressed && !disabled && styles.buttonPressed]}
    >
      <Text style={styles.primaryButtonText}>{label}</Text>
    </Pressable>
  )
}

export function SecondaryButton({
  disabled,
  label,
  onPress,
}: {
  disabled?: boolean
  label: string
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.secondaryButton, disabled && styles.buttonDisabled, pressed && !disabled && styles.buttonPressed]}
    >
      <Text style={styles.secondaryButtonText}>{label}</Text>
    </Pressable>
  )
}

export function PotCard({
  memberCount,
  meta,
  price,
}: {
  memberCount: number
  meta: LangkahGroupMeta
  price?: SolPrice
}) {
  const potSol = meta.stakeSol * memberCount
  return (
    <View style={styles.potCard}>
      <Text style={styles.potLabel}>POT SO FAR</Text>
      <Text style={styles.potValue}>{price ? formatIdr(potSol * price.idr) : '…'}</Text>
      <Text style={styles.potSub}>
        {formatSol(potSol)} · {memberCount} walker{memberCount === 1 ? '' : 's'} × {formatSol(meta.stakeSol)}
      </Text>
      <Text style={styles.potAttribution}>Valued with CoinGecko prices · Data by CoinGecko</Text>
    </View>
  )
}

export function StandingRow({
  isYou,
  maxSteps,
  rank,
  standing,
}: {
  isYou: boolean
  maxSteps: number
  rank: number
  standing: LangkahStanding
}) {
  const pct = maxSteps > 0 ? Math.max(4, Math.round((standing.totalSteps / maxSteps) * 100)) : 0
  return (
    <View style={[styles.standingRow, isYou && styles.standingRowYou]}>
      <View style={styles.standingTop}>
        <Text style={styles.standingName}>
          {rank} · {standing.name}
          {isYou ? ' (You)' : ''}
        </Text>
        <Text style={styles.standingSteps}>{formatSteps(standing.totalSteps)}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }, !isYou && rank > 1 && styles.fillMuted]} />
      </View>
      <Text style={styles.standingMeta}>
        {standing.daysPosted} day{standing.daysPosted === 1 ? '' : 's'} posted{standing.isCreator ? ' · group creator' : ''}
      </Text>
    </View>
  )
}

export function Banner({ children, tone = 'warn' }: PropsWithChildren<{ tone?: 'warn' | 'info' }>) {
  return (
    <View style={[styles.banner, tone === 'info' && styles.bannerInfo]}>
      <Text style={[styles.bannerText, tone === 'info' && styles.bannerInfoText]}>{children}</Text>
    </View>
  )
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <Text style={styles.fieldLabel}>{children}</Text>
}

export const styles = StyleSheet.create({
  banner: {
    backgroundColor: palette.warnBg,
    borderColor: palette.warnBorder,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  bannerInfo: {
    backgroundColor: palette.softGreen,
    borderColor: palette.softBorder,
  },
  bannerInfoText: {
    color: '#027A48',
  },
  bannerText: {
    color: palette.warnText,
    fontSize: 12,
    lineHeight: 17,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  card: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  content: {
    gap: 14,
    padding: 16,
    paddingBottom: 32,
  },
  fieldLabel: {
    color: palette.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  fill: {
    backgroundColor: palette.emerald,
    borderRadius: 99,
    height: 6,
  },
  fillMuted: {
    backgroundColor: '#98A2B3',
  },
  input: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 12,
    borderWidth: 1,
    color: palette.ink,
    fontSize: 15,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  potAttribution: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    marginTop: 8,
  },
  potCard: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 14,
    marginTop: 12,
    padding: 12,
  },
  potLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 9,
    letterSpacing: 1,
  },
  potSub: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
    marginTop: 3,
  },
  potValue: {
    color: palette.white,
    fontSize: 22,
    fontWeight: '800',
    marginTop: 2,
  },
  primaryButton: {
    backgroundColor: palette.emerald,
    borderRadius: 14,
    paddingVertical: 13,
  },
  primaryButtonText: {
    color: palette.white,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  screen: {
    backgroundColor: palette.bg,
    flex: 1,
  },
  secondaryButton: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
  },
  secondaryButtonText: {
    color: palette.ink,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  standingMeta: {
    color: palette.muted,
    fontSize: 10,
    marginTop: 4,
  },
  standingName: {
    color: palette.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  standingRow: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
  },
  standingRowYou: {
    backgroundColor: palette.softGreen,
    borderColor: palette.softBorder,
  },
  standingSteps: {
    color: palette.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  standingTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  track: {
    backgroundColor: palette.track,
    borderRadius: 99,
    height: 6,
    marginTop: 6,
  },
})
