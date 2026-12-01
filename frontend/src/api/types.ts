// Mirrors the backend's Pydantic schemas (backend/app/engine/events.py, backend/app/api/schemas.py).

export type AlgorithmId = 'bubble_sort' | 'insertion_sort' | 'merge_sort' | 'linear_search' | 'binary_search'
export type AlgorithmKind = 'sort' | 'search'
export type EventType =
  | 'compare'
  | 'swap'
  | 'write'
  | 'select'
  | 'partition'
  | 'found'
  | 'not_found'
  | 'complete'

export type VariableValue = number | string | boolean | null | number[]

export interface Mutation {
  index: number
  old: number
  new: number
}

export interface EventMetadata {
  comparisons: number
  swaps: number
  writes: number
}

export interface TraceEvent {
  step_id: number
  algorithm: AlgorithmId
  event_type: EventType
  description: string
  indices: number[]
  mutations: Mutation[]
  variables: Record<string, VariableValue>
  metadata: EventMetadata
}

export interface TraceStats {
  steps: number
  comparisons: number
  swaps: number
  writes: number
}

export interface Complexity {
  best: string
  average: string
  worst: string
  space: string
}

export interface AlgorithmInfo {
  id: AlgorithmId
  name: string
  kind: AlgorithmKind
  summary: string
  complexity: Complexity
  requires_target: boolean
  requires_sorted_input: boolean
}

export interface InputLimits {
  max_length: number
  min_value: number
  max_value: number
}

export interface AlgorithmCatalog {
  algorithms: AlgorithmInfo[]
  limits: InputLimits
}

export interface ExecutionResult {
  final_state: number[]
  found_index: number | null
}

export interface ExecutionSummary {
  id: string
  algorithm: AlgorithmId
  algorithm_name: string
  kind: AlgorithmKind
  created_at: string
  input: number[]
  target: number | null
  result: ExecutionResult
  stats: TraceStats
}

export interface ExecutionList {
  executions: ExecutionSummary[]
}

export interface Trace {
  execution_id: string
  algorithm: AlgorithmId
  initial_state: number[]
  target: number | null
  events: TraceEvent[]
  final_state: number[]
  found_index: number | null
  stats: TraceStats
}

export interface CreateExecutionRequest {
  algorithm: AlgorithmId
  input: number[]
  target?: number
}

export interface HealthResponse {
  status: string
  version: string
  stored_executions: number
}

export interface ApiErrorBody {
  code: string
  message: string
  field: string | null
  details: { field: string | null; message: string }[]
}
