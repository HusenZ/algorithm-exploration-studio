# Algorithm Exploration & Debugging Studio

A local-first tool for stepping through real algorithm executions. The backend runs an algorithm on your input and records every comparison, swap, write and decision as a typed, ordered event trace. The frontend replays that trace forwards and backwards, draws the array at every step, and shows the exact variables behind each decision.

This milestone is a complete vertical slice for sorting and searching: **Bubble Sort, Insertion Sort, Merge Sort, Linear Search and Binary Search**.

Everything runs locally and offline once dependencies are installed. There are no cloud services, external APIs, AI integrations, Docker or GPU requirements.

---

## Contents

- [Quick start](#quick-start)
- [Prerequisites](#prerequisites)
- [Setup](#setup)
- [Running](#running)
- [Using the app](#using-the-app)
- [Architecture](#architecture)
- [Event schema](#event-schema)
- [Supported algorithms](#supported-algorithms)
- [API](#api)
- [Design decisions](#design-decisions)
- [Testing](#testing)
- [Known limitations](#known-limitations)
- [Project structure](#project-structure)

---

## Quick start

```bash
# Terminal 1: backend on http://127.0.0.1:8000
cd backend
python3 -m venv .venv
.venv/bin/pip install -e ".[dev]"
.venv/bin/uvicorn app.main:app --reload --port 8000

# Terminal 2: frontend on http://localhost:5173
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

## Prerequisites

| Tool    | Version            | Notes                                                          |
| ------- | ------------------ | -------------------------------------------------------------- |
| Python  | 3.11 or newer      | Tested on 3.11, 3.12 and 3.14                                  |
| Node.js | 20 or newer        | Tested on 22 and 24; Vite 6 is used for wide Node 22 support   |
| npm     | bundled with Node  |                                                                |

The backend's lower dependency bounds (FastAPI 0.115, Pydantic 2.7) are tested, so older package mirrors work.

## Setup

### Backend

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -e ".[dev]"
```

`uv` works too: `uv venv .venv && uv pip install --python .venv/bin/python -e ".[dev]"`.
On Windows, use `.venv\Scripts\` instead of `.venv/bin/`.

### Frontend

```bash
cd frontend
npm install
```

`package-lock.json` pins exact versions. If an offline npm mirror lacks one of them, `npm install --no-package-lock` resolves the newest versions it has within the ranges in `package.json`.

## Running

Start the two processes in separate terminals.

**Backend** (from `backend/`):

```bash
.venv/bin/uvicorn app.main:app --reload --port 8000
```

Interactive API docs are then at http://127.0.0.1:8000/docs.

**Frontend** (from `frontend/`):

```bash
npm run dev
```

The Vite dev server proxies `/api` to `http://127.0.0.1:8000`, so the browser only talks to `localhost:5173`. For a production build, run `npm run build` and serve it with `npm run preview` (port 4173, same proxy).

Optional environment variables:

| Variable                 | Default                                          | Purpose                                  |
| ------------------------ | ------------------------------------------------ | ---------------------------------------- |
| `STUDIO_CORS_ORIGINS`    | `http://localhost:5173,http://127.0.0.1:5173`    | Origins allowed to call the API directly |
| `STUDIO_MAX_EXECUTIONS`  | `200`                                            | Executions kept in memory                |
| `VITE_API_BASE_URL`      | empty (use the proxy)                            | Absolute backend URL for the frontend    |

## Using the app

1. **Dashboard**: the algorithm catalog (complexities, input requirements) and the runs stored on the backend. **Replay** reopens any stored run.
2. **Studio**: choose an algorithm, type an array (`5, 1, 4` or `[5 1 4]`), add a target for searches, and press **Run**. Presets fill in random, sorted, reversed, duplicate-heavy or empty arrays.
3. **Playback**: Play/Pause, Previous, Next, Reset and Jump to end, a speed selector (1–50 steps/s) and a timeline slider. Keyboard: Space play/pause, ← → step, Home reset, End jump to end.
4. **Decision inspector**: the step number, event type, the engine's description, the values changed at this step, the algorithm's variables, running operation counters, the full array, and at the end the result plus whether the local replay matched the server's result.

Highlights: compared elements are amber, swaps rose, writes violet, selections sky blue, found and final elements green. Elements known to be in their final position are dark green. The active range (binary search window, merge range, insertion prefix) is shaded, and elements a search has ruled out are dimmed. Merge sort also shows its two buffers with the read pointers.

## Architecture

```
┌──────────────────────── backend (Python, FastAPI) ─────────────────────────┐
│                                                                            │
│  engine/                    services/                 api/                 │
│  ┌──────────────────────┐   ┌─────────────────────┐   ┌─────────────────┐  │
│  │ algorithms/*.py      │   │ ExecutionService    │   │ routes, schemas │  │
│  │   │ compare/swap/... │   │  create/get/list/   │◄──┤ error envelope  │◄─┼── HTTP /api/...
│  │   ▼                  │   │  step               │   └─────────────────┘  │
│  │ TraceRecorder ──────►│──►│        │            │                        │
│  │ (owns the array,     │   │        ▼            │                        │
│  │  emits TraceEvents)  │   │ ExecutionRepository │ (protocol; in-memory   │
│  │ replay.py, registry, │   │                     │  implementation)       │
│  │ validation           │   └─────────────────────┘                        │
│  └──────────────────────┘                                                  │
└────────────────────────────────────────────────────────────────────────────┘
                                     ▲ JSON trace (input + ordered events)
┌──────────────────────── frontend (React, TypeScript) ──────────────────────┐
│  api/client.ts ─► TraceReplayer (lib/replay.ts) ─► buildStepView ─►        │
│                   deltas + sparse checkpoints       (lib/stepView.ts)      │
│  playback reducer (hooks/playback.ts) ─► TracePlayer: ArrayVisualizer,     │
│                                          PlaybackControls, StepTimeline,   │
│                                          DecisionInspector                 │
└────────────────────────────────────────────────────────────────────────────┘
```

Layers and their rules:

- **`engine/`** has no knowledge of HTTP, storage or presentation. Algorithms receive a `TraceRecorder` and can only read or change the array through it.
- **`services/`** is transport-agnostic. It runs executions, stores them and rebuilds individual steps.
- **`api/`** maps HTTP to the service and turns every error into one JSON envelope.
- **frontend `lib/`** holds pure logic (replay, parsing, step view model) with no React. Components only render.

## Event schema

Every trace is the input plus an ordered list of events. An event (from a real run of Bubble Sort on `[3, 1, 2]`):

```json
{
  "step_id": 1,
  "algorithm": "bubble_sort",
  "event_type": "swap",
  "description": "Swap a[0]=3 and a[1]=1",
  "indices": [0, 1],
  "mutations": [
    { "index": 0, "old": 3, "new": 1 },
    { "index": 1, "old": 1, "new": 3 }
  ],
  "variables": { "pass": 1, "j": 0, "sorted_from": 3 },
  "metadata": { "comparisons": 1, "swaps": 1, "writes": 0 }
}
```

| Field         | Meaning                                                                                 |
| ------------- | --------------------------------------------------------------------------------------- |
| `step_id`     | Zero-based, contiguous position in the trace                                            |
| `event_type`  | `compare`, `swap`, `write`, `select`, `partition`, `found`, `not_found`, `complete`     |
| `description` | Explanation built from the actual values at that moment                                 |
| `indices`     | Array positions the event is about (used for highlighting)                              |
| `mutations`   | State changes as `{index, old, new}`; only `swap` (2) and `write` (1) have any          |
| `variables`   | Algorithm-local state: loop counters, key, bounds, merge buffers                        |
| `metadata`    | Running totals of comparisons, swaps and writes, including this event                   |

The array at step *k* is not stored; it is rebuilt by applying `mutations` from the input (see [Design decisions](#design-decisions)).

## Supported algorithms

| Algorithm      | Events emitted                                                  | Best / Avg / Worst              | Notes                                                                       |
| -------------- | --------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------- |
| Bubble Sort    | `compare`, `swap`, `complete`                                   | O(n) / O(n²) / O(n²)            | Stops after a pass with no swaps; tracks the settled suffix                 |
| Insertion Sort | `select` (key), `compare`, `write` (shift, insert), `complete`  | O(n) / O(n²) / O(n²)            | Shift-based; no write when the key is already in place                      |
| Merge Sort     | `partition` (split), `select` (merge), `compare`, `write`       | O(n log n) for all cases        | Top-down; ties take from the left run, so it is stable                      |
| Linear Search  | `compare`, `found` / `not_found`, `complete`                    | O(1) / O(n) / O(n)              | Returns the first occurrence                                                |
| Binary Search  | `partition` (range), `select` (mid), `compare`, `found` / `not_found` | O(1) / O(log n) / O(log n) | Requires ascending input; with duplicates returns the first match it lands on |

Input rules (enforced by the engine, mirrored in the UI): integers only, at most 50 elements, values from -999 to 999; a target is required for searches and rejected for sorts; binary search rejects unsorted input and names the first out-of-order pair. Empty arrays, duplicates, sorted and reverse-sorted inputs are all valid.

## API

All endpoints are under `/api`. OpenAPI docs: `/docs`.

| Method | Path                                    | Description                                                        |
| ------ | --------------------------------------- | ------------------------------------------------------------------ |
| GET    | `/api/health`                           | Liveness, version, number of stored executions                     |
| GET    | `/api/algorithms`                       | Catalog (kind, complexity, input requirements) and input limits    |
| POST   | `/api/executions`                       | Run an algorithm. Body `{algorithm, input, target?}`. Returns 201 with a `Location` header |
| GET    | `/api/executions?limit=20`              | Recent executions, newest first (`limit` 1–100)                    |
| GET    | `/api/executions/{id}`                  | Execution metadata, result and stats                               |
| GET    | `/api/executions/{id}/trace`            | Input, ordered events, and the engine's reported result            |
| GET    | `/api/executions/{id}/steps/{step}`     | One event plus the array after it, rebuilt by server-side replay   |

Example:

```bash
curl -s -X POST http://127.0.0.1:8000/api/executions \
  -H 'Content-Type: application/json' \
  -d '{"algorithm": "binary_search", "input": [1, 3, 5, 7, 9], "target": 7}'
```

Errors always use one envelope, with `field` naming the request field when there is one:

```json
{ "error": { "code": "invalid_input", "message": "Binary Search needs input sorted in ascending order, but a[0]=3 > a[1]=1", "field": "input", "details": [] } }
```

| Status | `code`               | When                                                                 |
| ------ | -------------------- | -------------------------------------------------------------------- |
| 422    | `invalid_request`    | Malformed body: unknown algorithm, non-integer values, extra fields, bad JSON |
| 422    | `invalid_input`      | Valid shape but not runnable: too long, out of range, missing or unexpected target, unsorted binary search input |
| 404    | `not_found`          | Unknown execution id                                                 |
| 404    | `step_not_found`     | Step index outside the trace                                         |

## Design decisions

**Algorithms can only touch the array through a recorder.** `TraceRecorder.compare/swap/write` perform the operation and emit its event in the same call, so a trace cannot disagree with what the algorithm did. Mechanical events (compare, swap, write) generate their own descriptions from the values just read or written; algorithms may only append their interpretation (e.g. "out of order, swap"). Semantic events (select, partition, found, not_found, complete) carry the algorithm's description, because only it knows why it picked a key, midpoint or range.

**Traces store deltas, not snapshots.** Each mutation records both `old` and `new`. Applying `new` from the input rebuilds any step; restoring `old` steps backwards, so no array copies are stored. Replay also checks every `old` value against the rebuilt state, so a corrupted or reordered trace fails loudly instead of rendering wrong data. Total stored mutations equal `2 × swaps + writes` (tested).

**The frontend adds sparse checkpoints.** `TraceReplayer` replays the trace once on load (verifying it), keeping one array copy every 32 steps. Any position is then at most 31 event applications away. On the largest possible trace (Bubble Sort, 50 reversed values, about 2,450 events) a seek plus re-render takes 5–14 ms.

**The client verifies the server.** After replaying, the UI compares its final array and found index with the result the engine reported and shows "Replay verified" (or a mismatch). The inspector's result is the replayed one.

**Validation happens in layers.** Pydantic checks request shape with strict integers (`"3"`, `2.5` and `true` are rejected). The engine checks domain rules, so every entry point (API, tests, a future WebSocket) shares them. The UI mirrors the same rules for instant feedback and shows server errors next to the field they name.

**Storage is in memory, behind a protocol.** Executions are deterministic and cheap to recompute, so durable storage is not needed yet. `ExecutionRepository` is a protocol; the bounded, thread-safe in-memory store can be replaced by SQLite without touching the service or routes.

**Ready for WebSockets.** `execute()` and `ExecutionService.create()` accept an `EventSink` callback that receives each event as it is recorded. A WebSocket endpoint can stream live executions through it, or stream stored traces with the service's `step` method.

**Frontend tests use real engine output.** `backend/scripts/export_fixtures.py` writes actual traces to `frontend/src/test/fixtures/engine-output.json`. A backend test fails if those fixtures drift from the engine, so frontend tests never run on hand-written data.

**The chart is drawn at real pixel size.** The SVG measures its container, so labels stay legible whether 5 or 50 bars are shown. No web fonts or CDNs are used.

## Testing

```bash
# Backend: 1,102 tests (engine, sequences, replay, validation, API, storage, fixtures)
cd backend
.venv/bin/python -m pytest

# Frontend: 107 tests (replay, parsing, step view, playback, API client, components, app flow)
cd frontend
npm test

# Frontend type check and production build
npm run typecheck
npm run build
```

What the suites cover:

- **Algorithms**: every algorithm on edge cases (empty, single, duplicates, all equal, sorted, reversed, value bounds, maximum length) and seeded random inputs, checked against Python's `sorted()` and `list.index`, plus cost properties (bubble sort early exit, insertion sort best and worst cases, merge sort's n log n bound, binary search's log n bound, merge stability).
- **Event sequences**: exact event sequences for small inputs, plus invariants for 300 random traces (contiguous ids, one `complete` at the end, mutation counts per type, cumulative counters, and descriptions that quote the replayed values).
- **Replay**: the replayed result equals both the engine's result and the ground truth; stepping backwards retraces every forward state; random seeks match fresh replays; corrupted traces are rejected; JSON round trips preserve traces.
- **API**: every endpoint, status code and error envelope, strict typing, gzip, CORS and store eviction.
- **Frontend**: replay at every position with several checkpoint intervals, input parsing, the playback state machine, the playback controls, the full player driven by real traces (stepping, play/pause with fake timers, speed, keyboard, timeline, results), the input editor's validation, and an app-level run-and-replay flow.

Regenerate the frontend fixtures after changing an algorithm:

```bash
cd backend
.venv/bin/python -m scripts.export_fixtures
```

## Known limitations

- Executions are held in backend memory and are lost when the backend restarts (at most 200 are kept).
- Inputs are limited to 50 integers between -999 and 999. Floats and strings are not supported.
- Binary search returns the first match it lands on among duplicates, not necessarily the leftmost.
- Only sorting and searching are implemented. Graph algorithms, dynamic programming, side-by-side comparisons and advanced debugging tools are not built yet.
- Traces are delivered over REST in one response; there is no live streaming yet (the `EventSink` hook exists for it).
- The layout is designed for desktop widths. It stacks into one column on narrower screens but is not optimised for phones.
- There is no authentication; the app is meant for local, single-user use.

## Project structure

```
backend/
  app/
    engine/            events.py, recorder.py, replay.py, registry.py,
                       validation.py, executor.py, algorithms/*.py
    services/          execution_service.py
    storage/           repository.py
    api/               routes/, schemas.py, errors.py, dependencies.py
    main.py            app factory, middleware
    config.py          settings from environment variables
  scripts/             export_fixtures.py
  tests/               engine, replay, API, storage and fixture tests
frontend/
  src/
    api/               types.ts, client.ts
    lib/               replay.ts, stepView.ts, parseInput.ts, presets.ts, ...
    hooks/             playback.ts, usePlayback.ts, useApi.ts, ...
    components/        dashboard/, studio/, player/, layout/, ui/
    test/              setup.ts, fixtures.ts, fixtures/engine-output.json
```

## License

MIT. See [LICENSE](LICENSE).
