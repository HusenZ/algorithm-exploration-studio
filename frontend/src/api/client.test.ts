import { describe, expect, it, vi } from 'vitest'

import { api, ApiError } from './client'

// These tests stub `fetch` to check how the client handles HTTP responses.
// They do not simulate algorithm execution.
function respond(status: number, body: unknown) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(body === undefined ? '' : JSON.stringify(body), { status }),
  )
}

describe('api client', () => {
  it('posts the execution request as JSON', async () => {
    const fetchSpy = respond(201, { id: 'abc' })
    await api.createExecution({ algorithm: 'linear_search', input: [1, 2], target: 2 })
    const [url, init] = fetchSpy.mock.calls[0]!
    expect(url).toBe('/api/executions')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({ algorithm: 'linear_search', input: [1, 2], target: 2 })
  })

  it('turns the backend error envelope into an ApiError with its field', async () => {
    respond(422, {
      error: { code: 'invalid_input', message: 'Linear Search needs a search target', field: 'target', details: [] },
    })
    const error = await api.createExecution({ algorithm: 'linear_search', input: [1] }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 422,
      code: 'invalid_input',
      field: 'target',
      message: 'Linear Search needs a search target',
    })
  })

  it('reports an unreachable backend', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(api.health()).rejects.toMatchObject({ code: 'network_error' })
  })

  it('reports a proxy 5xx without an envelope as backend_unavailable', async () => {
    respond(502, undefined)
    await expect(api.algorithms()).rejects.toMatchObject({ code: 'backend_unavailable', status: 502 })
  })

  it('encodes execution ids in the trace URL', async () => {
    const fetchSpy = respond(200, {})
    await api.getTrace('a/b')
    expect(fetchSpy.mock.calls[0]![0]).toBe('/api/executions/a%2Fb/trace')
  })
})
