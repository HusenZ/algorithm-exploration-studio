import { type DependencyList, useCallback, useEffect, useState } from 'react'

import { ApiError, toApiError } from '../api/client'

export interface ApiState<T> {
  data: T | null
  error: ApiError | null
  loading: boolean
  reload: () => void
}

/** Load data on mount and whenever `deps` change; ignores responses that arrive after unmount. */
export function useApi<T>(load: () => Promise<T>, deps: DependencyList = []): ApiState<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(true)
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    load().then(
      (result) => {
        if (cancelled) return
        setData(result)
        setError(null)
        setLoading(false)
      },
      (err: unknown) => {
        if (cancelled) return
        setError(toApiError(err))
        setLoading(false)
      },
    )
    return () => {
      cancelled = true
    }
    // `load` is usually an inline closure, so it is deliberately not a dependency;
    // callers control refetching through `deps` and `reload`.
  }, [nonce, ...deps])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  return { data, error, loading, reload }
}
