import { useId, useRef, type KeyboardEvent } from 'react'
import type { SegmentedControlProps } from '../types/ui'

export function SegmentedControl<T extends string>({ label, value, options, onChange }: SegmentedControlProps<T>) {
  const labelId = useId()
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const current = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )

  const move = (index: number) => {
    const next = (index + options.length) % options.length
    onChange(options[next].value)
    refs.current[next]?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault()
      move(current + 1)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault()
      move(current - 1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      move(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      move(options.length - 1)
    }
  }

  return (
    <div className="flex items-center gap-2.5">
      <span id={labelId} className="text-sm font-medium text-ink">
        {label}
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="flex h-9 rounded-control border border-line-strong/70 bg-surface p-0.5">
        {options.map((option, index) => {
          const selected = index === current
          return (
            <button
              key={option.value}
              ref={(node) => {
                refs.current[index] = node
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(option.value)}
              onKeyDown={onKeyDown}
              className={`min-w-8 rounded-xs px-2.5 font-mono text-sm transition-colors duration-150 ${
                selected ? 'bg-ink font-semibold text-surface' : 'text-ink-soft hover:bg-sunken hover:text-ink'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
