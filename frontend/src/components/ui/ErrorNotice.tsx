import { button } from './styles'

interface ErrorNoticeProps {
  title: string
  message: string
  onRetry?: () => void
}

export function ErrorNotice({ title, message, onRetry }: ErrorNoticeProps) {
  return (
    <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-sm">
      <p className="font-semibold text-rose-200">{title}</p>
      <p className="mt-1 break-words text-rose-100/90">{message}</p>
      {onRetry && (
        <button type="button" className={`${button.secondary} mt-3`} onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}
