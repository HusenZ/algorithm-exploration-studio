import { type FormEvent, useMemo, useState } from 'react'

import type { ApiError } from '../../api/client'
import type { AlgorithmInfo, CreateExecutionRequest, InputLimits } from '../../api/types'
import { firstDescent, formatArray, parseArray, parseTarget } from '../../lib/parseInput'
import { generatePreset, PRESET_SIZES, PRESETS, type PresetId } from '../../lib/presets'
import { ErrorNotice } from '../ui/ErrorNotice'
import { Panel } from '../ui/Panel'
import { button, field, label } from '../ui/styles'

interface InputEditorProps {
  algorithm: AlgorithmInfo
  limits: InputLimits
  running: boolean
  /** Error from the last run attempt; shown next to the field it names. */
  serverError: ApiError | null
  onRun: (request: CreateExecutionRequest) => void
  onEdit?: () => void
  initialArray?: string
  initialTarget?: string
}

export function InputEditor({
  algorithm,
  limits,
  running,
  serverError,
  onRun,
  onEdit,
  initialArray = '5, 1, 4, 2, 8, 3',
  initialTarget = '4',
}: InputEditorProps) {
  const [arrayText, setArrayText] = useState(initialArray)
  const [targetText, setTargetText] = useState(initialTarget)
  const [presetSize, setPresetSize] = useState<number>(12)

  const parsedArray = useMemo(() => parseArray(arrayText, limits), [arrayText, limits])
  const parsedTarget = useMemo(() => parseTarget(targetText, limits), [targetText, limits])
  const values = parsedArray.ok ? parsedArray.value : null
  const needsTarget = algorithm.requires_target
  const descent = values && algorithm.requires_sorted_input ? firstDescent(values) : null

  const arrayError = !parsedArray.ok ? parsedArray.error : serverError?.field === 'input' ? serverError.message : null
  const targetError = !needsTarget
    ? null
    : !parsedTarget.ok
      ? parsedTarget.error
      : serverError?.field === 'target'
        ? serverError.message
        : null
  const generalError = serverError && serverError.field !== 'input' && serverError.field !== 'target' ? serverError : null
  const canRun = values !== null && (!needsTarget || parsedTarget.ok) && descent === null && !running

  const editArray = (text: string) => {
    setArrayText(text)
    onEdit?.()
  }
  const editTarget = (text: string) => {
    setTargetText(text)
    onEdit?.()
  }

  const applyPreset = (id: PresetId) => editArray(formatArray(generatePreset(id, presetSize, algorithm.requires_sorted_input)))
  const sortInput = () => values && editArray(formatArray([...values].sort((a, b) => a - b)))
  const pickTarget = () => {
    if (values && values.length > 0) editTarget(String(values[Math.floor(Math.random() * values.length)]))
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!canRun || values === null) return
    const request: CreateExecutionRequest = { algorithm: algorithm.id, input: values }
    if (needsTarget && parsedTarget.ok) request.target = parsedTarget.value
    onRun(request)
  }

  return (
    <Panel title="Input">
      <form onSubmit={submit} noValidate className="space-y-5">
        <div>
          <label htmlFor="array-input" className={label}>
            Array
          </label>
          <textarea
            id="array-input"
            rows={3}
            spellCheck={false}
            value={arrayText}
            onChange={(e) => editArray(e.target.value)}
            aria-invalid={arrayError !== null}
            aria-describedby="array-help"
            className={`${field} resize-y`}
            placeholder="e.g. 5, 1, 4, 2, 8"
          />
          <div id="array-help" className="mt-1 flex justify-between gap-3 text-xs text-slate-500">
            <span>
              Whole numbers from {limits.min_value} to {limits.max_value}, separated by commas or spaces.
            </span>
            <span className="shrink-0 tabular-nums">
              {values ? values.length : '?'} / {limits.max_length}
            </span>
          </div>
          {arrayError && (
            <p role="alert" className="mt-1.5 text-xs text-rose-300">
              {arrayError}
            </p>
          )}
          {values && values.length === 0 && (
            <p className="mt-1.5 text-xs text-slate-400">Empty array: the algorithm will finish immediately.</p>
          )}
          {descent !== null && values && (
            <div role="status" className="mt-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-100">
              {algorithm.name} needs ascending input, but a[{descent - 1}]={values[descent - 1]} &gt; a[{descent}]=
              {values[descent]}.
              <button type="button" onClick={sortInput} className={`${button.chip} ml-2`}>
                Sort input
              </button>
            </div>
          )}
        </div>

        <div>
          <p className={label}>Presets</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((preset) => (
              <button key={preset.id} type="button" title={preset.hint} className={button.chip} onClick={() => applyPreset(preset.id)}>
                {preset.label}
              </button>
            ))}
            <select
              aria-label="Preset size"
              value={presetSize}
              onChange={(e) => setPresetSize(Number(e.target.value))}
              className="ml-auto rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-300"
            >
              {PRESET_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} values
                </option>
              ))}
            </select>
          </div>
        </div>

        {needsTarget && (
          <div>
            <label htmlFor="target-input" className={label}>
              Target
            </label>
            <div className="flex gap-2">
              <input
                id="target-input"
                inputMode="numeric"
                autoComplete="off"
                value={targetText}
                onChange={(e) => editTarget(e.target.value)}
                aria-invalid={targetError !== null}
                className={field}
                placeholder="Value to find"
              />
              <button
                type="button"
                className={`${button.secondary} shrink-0`}
                onClick={pickTarget}
                disabled={!values || values.length === 0}
              >
                Pick from array
              </button>
            </div>
            {targetError && (
              <p role="alert" className="mt-1.5 text-xs text-rose-300">
                {targetError}
              </p>
            )}
          </div>
        )}

        {generalError && <ErrorNotice title="The run failed" message={generalError.message} />}

        <button type="submit" className={`${button.primary} w-full`} disabled={!canRun}>
          {running ? 'Running…' : `Run ${algorithm.name}`}
        </button>
      </form>
    </Panel>
  )
}
