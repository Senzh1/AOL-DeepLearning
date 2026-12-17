import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'

export function QuickSearch() {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = query.trim()
    if (trimmed) navigate(`/pelanggaran?q=${encodeURIComponent(trimmed)}`)
  }

  return (
    <form role="search" onSubmit={submit} className="relative hidden w-full max-w-sm md:block">
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3.5 my-auto text-muted">
        <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        aria-label="Cari pelanggaran"
        placeholder="Cari nomor polisi atau kamera"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        autoComplete="off"
        spellCheck={false}
        className="h-10 w-full rounded-control border border-line-strong/60 bg-canvas pr-3 pl-10 text-sm text-ink placeholder:text-muted hover:border-line-strong focus:border-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary/20"
      />
    </form>
  )
}
