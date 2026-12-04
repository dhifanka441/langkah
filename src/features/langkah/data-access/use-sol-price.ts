import { useQuery } from '@tanstack/react-query'

export interface SolPrice {
  idr: number
  usd: number
}

const COINGECKO_BASE_URL = process.env.EXPO_PUBLIC_COINGECKO_BASE_URL ?? 'https://api.coingecko.com/api/v3'
const COINGECKO_PRICE_URL = `${COINGECKO_BASE_URL}/simple/price?ids=solana&vs_currencies=idr,usd`

/**
 * Live SOL price from the CoinGecko public API — keyless, no API key anywhere
 * in the app. Used to value stakes and pots in IDR (and USD).
 */
export function useSolPrice() {
  return useQuery({
    queryFn: async (): Promise<SolPrice> => {
      const response = await fetch(COINGECKO_PRICE_URL)
      if (!response.ok) {
        throw new Error(`CoinGecko price request failed (${response.status})`)
      }
      const json = (await response.json()) as { solana?: { idr?: number; usd?: number } }
      const idr = json.solana?.idr
      const usd = json.solana?.usd
      if (typeof idr !== 'number' || typeof usd !== 'number') {
        throw new Error('CoinGecko price response was incomplete')
      }
      return { idr, usd }
    },
    queryKey: ['langkah', 'sol-price'],
    retry: 2,
    staleTime: 60_000,
  })
}

/** Format a number as Indonesian Rupiah, e.g. 220000 -> "Rp 220.000". */
export function formatIdr(value: number): string {
  const rounded = Math.round(value)
  const grouped = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${rounded < 0 ? '-' : ''}Rp ${grouped}`
}

export function formatSol(value: number): string {
  return `${value.toLocaleString('en-US', { maximumFractionDigits: 6 })} SOL`
}

export function formatSteps(value: number): string {
  return value.toLocaleString('en-US')
}
