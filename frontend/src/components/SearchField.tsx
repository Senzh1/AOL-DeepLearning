import { useId } from 'react'
import { inputClass, labelClass } from '../lib/ui'
import type { SearchFieldProps } from '../types/ui'

export function SearchField({ label, value, placeholder, onChange, className = '' }: SearchFieldProps) {
  const id = useId()
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 my-auto text-muted">
          <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <input
          id={id}
          type="search"
          className={`${inputClass} pr-16 pl-9`}
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
        />
        {value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            className="absolute inset-y-0 right-1 my-auto h-7 rounded-control px-2 text-xs font-medium text-muted hover:bg-sunken hover:text-ink"
            aria-label={`Kosongkan ${label.toLowerCase()}`}
          >
            Hapus
          </button>
        ) : null}
      </div>
    </div>
  )
}
