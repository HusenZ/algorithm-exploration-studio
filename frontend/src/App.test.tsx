import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'
import type { ExecutionSummary, Trace } from './api/types'
import { fixtureCatalog, fixtureTrace } from './test/fixtures'

// End-to-end flow through the whole UI with the network stubbed. The stub serves
// real engine output: `linear_found` is exactly what the backend returns for
// input [7, 3, 9, 3] with target 3.

function summaryFor(trace: Trace): ExecutionSummary {
  return {
    id: trace.execution_id,
    algorithm: trace.algorithm,
    algorithm_name: 'Linear Search',
    kind: 'search',
    created_at: '2026-01-01T09:30:00Z',
    input: trace.initial_state,
    target: trace.target,
    result: { final_state: trace.final_state, found_index: trace.found_index },
    stats: trace.stats,
  }
}

function stubBackend() {
  const trace = fixtureTrace('linear_found')
  const stored: ExecutionSummary[] = []
  const requests: { method: string; url: string; body: unknown }[] = []

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    const body = init?.body ? JSON.parse(String(init.body)) : null
    requests.push({ method, url, body })
    const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status })

    if (url === '/api/algorithms') return json(fixtureCatalog())
    if (url === '/api/health') return json({ status: 'ok', version: '0.1.0', stored_executions: stored.length })
    if (url.startsWith('/api/executions?')) return json({ executions: [...stored].reverse() })
    if (url === '/api/executions' && method === 'POST') {
      if (JSON.stringify(body) !== JSON.stringify({ algorithm: 'linear_search', input: [7, 3, 9, 3], target: 3 })) {
        return json({ error: { code: 'unexpected', message: 'stub only knows one request', field: null, details: [] } }, 500)
      }
      stored.push(summaryFor(trace))
      return json(summaryFor(trace), 201)
    }
    if (url === `/api/executions/${trace.execution_id}/trace`) return json(trace)
    return json({ error: { code: 'not_found', message: url, field: null, details: [] } }, 404)
  })
  return { trace, requests }
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('App', () => {
  it('shows the catalog on the dashboard and opens an algorithm in the studio', async () => {
    stubBackend()
    const user = userEvent.setup()
    render(<App />)

    const cards = await screen.findAllByRole('article')
    expect(cards.map((c) => within(c).getByRole('heading').textContent)).toEqual([
      'Bubble Sort',
      'Insertion Sort',
      'Merge Sort',
      'Linear Search',
      'Binary Search',
    ])
    expect(screen.getByText('No executions yet. Runs you start in the studio appear here.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Explore Binary Search' }))
    expect(screen.getByRole('button', { name: 'Studio' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('radio', { name: /Binary Search/ })).toBeChecked()
    expect(screen.getByRole('textbox', { name: 'Target' })).toBeInTheDocument()
  })

  it('runs an algorithm, steps through it, and lists it on the dashboard', async () => {
    const { trace, requests } = stubBackend()
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('button', { name: 'Open the studio' }))
    await user.click(screen.getByRole('radio', { name: /Linear Search/ }))
    const arrayField = screen.getByRole('textbox', { name: 'Array' })
    await user.clear(arrayField)
    await user.type(arrayField, '7, 3, 9, 3')
    const targetField = screen.getByRole('textbox', { name: 'Target' })
    await user.clear(targetField)
    await user.type(targetField, '3')
    await user.click(screen.getByRole('button', { name: 'Run Linear Search' }))

    expect(await screen.findByText('Replay verified')).toBeInTheDocument()
    expect(requests.find((r) => r.method === 'POST')?.body).toEqual({ algorithm: 'linear_search', input: [7, 3, 9, 3], target: 3 })

    await user.click(screen.getByRole('button', { name: 'Next step' }))
    expect(screen.getByTestId('step-description')).toHaveTextContent(trace.events[0]!.description)

    await user.click(screen.getByRole('button', { name: 'Dashboard' }))
    const table = await screen.findByRole('table')
    expect(within(table).getByText('found at index 1')).toBeInTheDocument()

    // Replaying from the dashboard returns to the studio with the same trace.
    await user.click(within(table).getByRole('button', { name: /^Replay Linear Search run/ }))
    expect(await screen.findByText('Replay verified')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Studio' })).toHaveAttribute('aria-current', 'page')
  })

  it('explains how to start the backend when it is unreachable', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
    render(<App />)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Could not load the algorithm catalog')
    expect(alert).toHaveTextContent('uvicorn app.main:app --port 8000')
    expect(screen.getByText('Backend offline')).toBeInTheDocument()
  })

  it('recovers fully when the backend comes back and the user retries', async () => {
    let online = false
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (!online) throw new TypeError('Failed to fetch')
      const url = String(input)
      const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200 })
      if (url === '/api/algorithms') return json(fixtureCatalog())
      if (url === '/api/health') return json({ status: 'ok', version: '0.1.0', stored_executions: 0 })
      return json({ executions: [] })
    })
    const user = userEvent.setup()
    render(<App />)

    await screen.findByRole('alert')
    online = true
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('No executions yet. Runs you start in the studio appear here.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('Backend v0.1.0')).toBeInTheDocument()
  })
})
