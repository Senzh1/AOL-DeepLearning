export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

const base =
  'inline-flex items-center justify-center gap-2 rounded-control px-3.5 h-9 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-55'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-hover',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-sunken',
  ghost: 'text-ink-soft hover:bg-sunken hover:text-ink',
  danger: 'border border-alarm-700/40 bg-surface text-alarm-700 hover:bg-alarm-50',
}

export function buttonClass(variant: ButtonVariant = 'secondary', extra = ''): string {
  return [base, variants[variant], extra].filter(Boolean).join(' ')
}

export const inputClass =
  'h-9 w-full rounded-control border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-muted/80 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 aria-[invalid=true]:border-alarm-500'

export const panelClass = 'rounded-panel border border-line bg-surface shadow-raised'
