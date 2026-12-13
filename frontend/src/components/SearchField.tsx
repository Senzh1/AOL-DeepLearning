import { useId } from 'react'
import { inputClass } from '../lib/ui'

interface SearchFieldProps {
  label: string
  value: string
  placeholder?: string
  onChange: (value: string) => void
  className?: string
}

export function SearchField({ label, value, placeholder, onChange, className = '' }: SearchFieldProps) {
  const id = useId()
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-xs font-medium text-muted">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type="search"
          className={`${inputClass} pr-16 [&::-webkit-search-cancel-button]:hidden`}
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
            className="absolute inset-y-0 right-1 my-auto h-7 rounded-control px-2 text-xs text-muted hover:bg-sunken hover:text-ink"
            aria-label={`Kosongkan ${label.toLowerCase()}`}
          >
            Hapus
          </button>
        ) : null}
      </div>
    </div>
  )
}
