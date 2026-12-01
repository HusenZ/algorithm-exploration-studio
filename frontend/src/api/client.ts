import type {
  AlgorithmCatalog,
  ApiErrorBody,
  CreateExecutionRequest,
  ExecutionList,
  ExecutionSummary,
  HealthResponse,
  Trace,
} from './types'

/** An error the UI can show: the backend's error envelope, or a transport failure. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly field: string | null

  constructor(status: number, code: string, message: string, field: string | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.field = field
  }
}

export const BACKEND_HINT = 'Start it from backend/ with: .venv/bin/uvicorn app.main:app --port 8000'

// Empty by default: requests go to the same origin and Vite proxies /api to the backend.
const BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? ''

function isErrorEnvelope(body: unknown): body is { error: ApiErrorBody } {
  return typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'object'
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    })
  } catch {
    throw new ApiError(0, 'network_error', `Cannot reach the backend. ${BACKEND_HINT}`)
  }

  const text = await response.text()
  let body: unknown = null
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      body = null
    }
  }

  if (!response.ok) {
    if (isErrorEnvelope(body)) {
      const { code, message, field } = body.error
      throw new ApiError(response.status, code, message, field)
    }
    if (response.status >= 500) {
      // The dev-server proxy answers 5xx with no envelope when the backend is down.
      throw new ApiError(response.status, 'backend_unavailable', `The backend did not respond. ${BACKEND_HINT}`)
    }
    throw new ApiError(response.status, 'http_error', `Request failed with status ${response.status}`)
  }
  return body as T
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  return new ApiError(0, 'unexpected_error', error instanceof Error ? error.message : String(error))
}

export const api = {
  health: () => request<HealthResponse>('/api/health'),
  algorithms: () => request<AlgorithmCatalog>('/api/algorithms'),
  listExecutions: (limit = 20) => request<ExecutionList>(`/api/executions?limit=${limit}`),
  createExecution: (body: CreateExecutionRequest) =>
    request<ExecutionSummary>('/api/executions', { method: 'POST', body: JSON.stringify(body) }),
  getTrace: (executionId: string) => request<Trace>(`/api/executions/${encodeURIComponent(executionId)}/trace`),
}
