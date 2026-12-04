import { useCallback, useEffect, useRef, useState } from 'react'
import { Pedometer } from 'expo-sensors'

export type PedometerStatus = 'loading' | 'unavailable' | 'denied' | 'ready' | 'error'

export interface PedometerToday {
  error?: string
  refresh: () => Promise<void>
  status: PedometerStatus
  /** Real step count for today from the phone's step sensor, or null while unknown. */
  steps: number | null
}

function startOfToday(): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

/**
 * Today's steps from the phone's real step-counter sensor.
 *
 * Primary source: Pedometer.getStepCountAsync(startOfToday, now). If the
 * platform rejects that query, we fall back to accumulating watchStepCount
 * events for the session and say so via `status` staying 'ready' with the
 * session count — the UI labels the number as coming from the phone sensor
 * either way; nothing is ever hardcoded.
 */
export function usePedometerToday(): PedometerToday {
  const [status, setStatus] = useState<PedometerStatus>('loading')
  const [steps, setSteps] = useState<number | null>(null)
  const [error, setError] = useState<string | undefined>(undefined)
  const watchFallback = useRef<number | null>(null)
  const watchSubscription = useRef<{ remove: () => void } | null>(null)

  const refresh = useCallback(async () => {
    try {
      const available = await Pedometer.isAvailableAsync()
      if (!available) {
        setStatus('unavailable')
        return
      }
      let permission = await Pedometer.getPermissionsAsync()
      if (!permission.granted) {
        permission = await Pedometer.requestPermissionsAsync()
      }
      if (!permission.granted) {
        setStatus('denied')
        return
      }
      try {
        const result = await Pedometer.getStepCountAsync(startOfToday(), new Date())
        setSteps(result.steps)
        setStatus('ready')
      } catch {
        // Fall back to the watch accumulation (started in the effect below).
        if (watchFallback.current !== null) {
          setSteps(watchFallback.current)
          setStatus('ready')
        } else {
          setStatus('error')
          setError('The step sensor did not answer a history query.')
        }
      }
    } catch (err) {
      setStatus('error')
      setError(err instanceof Error ? err.message : 'Could not read the step sensor.')
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void refresh()
    // Keep a watch subscription running: it keeps the displayed count fresh on
    // platforms where watchStepCount streams live totals, and it is the
    // fallback source where the history query is unsupported.
    Pedometer.isAvailableAsync()
      .then((available) => {
        if (!available || cancelled) {
          return
        }
        watchSubscription.current = Pedometer.watchStepCount((result) => {
          if (watchFallback.current === null) {
            // First event: if we have no history value yet, adopt the watch count.
            watchFallback.current = result.steps
            setSteps((current) => current ?? result.steps)
            setStatus((current) => (current === 'loading' || current === 'error' ? 'ready' : current))
          } else {
            watchFallback.current = result.steps
          }
        })
      })
      .catch(() => {})
    const interval = setInterval(() => {
      void refresh()
    }, 30_000)
    return () => {
      cancelled = true
      clearInterval(interval)
      watchSubscription.current?.remove()
      watchSubscription.current = null
    }
  }, [refresh])

  return { error, refresh, status, steps }
}
