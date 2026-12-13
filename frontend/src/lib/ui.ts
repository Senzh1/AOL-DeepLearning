export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'confirm' | 'wall'

const base =
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-control px-3.5 h-9 text-sm font-medium whitespace-nowrap transition-[background-color,border-color,color] duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-55'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-surface hover:bg-primary-hover active:bg-ink',
  secondary: 'border border-line-strong/70 bg-surface text-ink hover:border-line-strong hover:bg-sunken active:bg-tint',
  ghost: 'text-ink-soft hover:bg-sunken hover:text-ink active:bg-tint',
  danger: 'border border-alarm-line/60 bg-surface text-alarm-strong hover:border-alarm-line hover:bg-alarm-tint',
  confirm: 'bg-alarm-fill text-surface hover:bg-alarm-strong active:bg-ink',
  wall: 'border border-wall-line bg-wall-raised text-wall-ink hover:border-wall-muted hover:bg-wall-line',
}

export function buttonClass(variant: ButtonVariant = 'secondary', extra = ''): string {
  return [base, variants[variant], extra].filter(Boolean).join(' ')
}

export const inputClass =
  'h-9 w-full rounded-control border border-line-strong/70 bg-surface px-3 text-sm text-ink placeholder:text-muted transition-[border-color,box-shadow] duration-150 hover:border-line-strong focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 aria-[invalid=true]:border-alarm-line aria-[invalid=true]:ring-alarm-line/20'

export const panelClass = 'rounded-panel border border-line bg-surface'

export const labelClass = 'text-xs font-medium text-ink-soft'

export const linkClass = 'font-medium text-primary underline decoration-primary/40 underline-offset-3 hover:decoration-primary'
