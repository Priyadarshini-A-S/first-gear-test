// Shared form, feedback and layout primitives in the FirstGear visual style.
import { useEffect, useId, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, HelpCircle, Info, Loader2, RefreshCw, XCircle } from 'lucide-react';
import Modal from './Modal';

// ---------------------------------------------------------------- buttons
type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
const VARIANT: Record<Variant, string> = {
  primary: 'bg-[#B46A72] text-white hover:bg-[#9C565E] border border-transparent',
  secondary: 'border border-[#E4DCCB] bg-white text-[#2D3A47] hover:bg-[#FFF7E6]',
  danger: 'bg-rose-700 text-white hover:bg-rose-800 border border-transparent',
  ghost: 'text-[#2D3A47] hover:bg-[#FFF7E6] border border-transparent',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md';
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({ variant = 'primary', size = 'md', loading, icon, children, className = '', disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
        size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2 text-sm'
      } ${VARIANT[variant]} ${className}`}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- form fields
const INPUT_CLASS =
  'mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none focus:ring-2 focus:ring-[#B46A72]/20 disabled:bg-slate-50';

interface FieldShellProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  help?: string;
  id: string;
  children: ReactNode;
}

function FieldShell({ label, error, hint, required, help, id, children }: FieldShellProps) {
  return (
    <div>
      <label htmlFor={id} className="flex items-center gap-1 text-sm font-medium text-[#2D3A47]">
        {label}
        {required && <span className="text-rose-700" aria-hidden>*</span>}
        {help && <HelpTip text={help} />}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs font-medium text-rose-700">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-[#374151]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type Common = { label: string; error?: string; hint?: string; help?: string };

export function TextField({ label, error, hint, help, id, required, ...rest }: Common & InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId();
  const fid = id || auto;
  return (
    <FieldShell label={label} error={error} hint={hint} help={help} required={required} id={fid}>
      <input
        id={fid}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined}
        className={`${INPUT_CLASS} ${error ? 'border-rose-400' : 'border-slate-200'}`}
        {...rest}
      />
    </FieldShell>
  );
}

export function SelectField({ label, error, hint, help, id, required, children, ...rest }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  const auto = useId();
  const fid = id || auto;
  return (
    <FieldShell label={label} error={error} hint={hint} help={help} required={required} id={fid}>
      <select
        id={fid}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        className={`${INPUT_CLASS} ${error ? 'border-rose-400' : 'border-slate-200'}`}
        {...rest}
      >
        {children}
      </select>
    </FieldShell>
  );
}

export function TextAreaField({ label, error, hint, help, id, required, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId();
  const fid = id || auto;
  return (
    <FieldShell label={label} error={error} hint={hint} help={help} required={required} id={fid}>
      <textarea
        id={fid}
        required={required}
        rows={3}
        aria-invalid={Boolean(error) || undefined}
        className={`${INPUT_CLASS} ${error ? 'border-rose-400' : 'border-slate-200'}`}
        {...rest}
      />
    </FieldShell>
  );
}

export const FILTER_SELECT_CLASS =
  'h-10 rounded-xl border border-[#E4DCCB] bg-white px-3 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none focus:ring-2 focus:ring-[#B46A72]/25';

// ---------------------------------------------------------------- feedback
export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 px-5 py-12 text-sm text-[#374151]">
      <Loader2 className="h-5 w-5 animate-spin text-[#B46A72]" aria-hidden />
      {label}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-8 text-center">
      <XCircle className="h-7 w-7 text-rose-700" aria-hidden />
      <p className="text-sm font-medium text-rose-900">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

type NoticeTone = 'success' | 'error' | 'info' | 'warning';
const NOTICE: Record<NoticeTone, { cls: string; Icon: typeof Info }> = {
  success: { cls: 'border-[#A8B58A] bg-[#A8B58A]/20 text-[#2D3A47]', Icon: CheckCircle2 },
  error: { cls: 'border-rose-300 bg-rose-50 text-rose-900', Icon: XCircle },
  info: { cls: 'border-[#A9B7C6] bg-[#A9B7C6]/20 text-[#2D3A47]', Icon: Info },
  warning: { cls: 'border-[#B46A72]/50 bg-[#FFF7E6] text-[#2D3A47]', Icon: AlertTriangle },
};

export function Notice({ tone = 'info', children, onClose }: { tone?: NoticeTone; children: ReactNode; onClose?: () => void }) {
  const { cls, Icon } = NOTICE[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${cls}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Dismiss message" className="text-xs underline cursor-pointer">
          Dismiss
        </button>
      )}
    </div>
  );
}

/** Auto-dismissing flash message state helper. */
export function useFlash(timeout = 5000) {
  const [flash, setFlash] = useState<{ tone: NoticeTone; text: string } | null>(null);
  useEffect(() => {
    if (!flash || flash.tone === 'error') return undefined;
    const t = setTimeout(() => setFlash(null), timeout);
    return () => clearTimeout(t);
  }, [flash, timeout]);
  const node = flash ? (
    <Notice tone={flash.tone} onClose={() => setFlash(null)}>
      {flash.text}
    </Notice>
  ) : null;
  return { flash: node, setFlash, success: (text: string) => setFlash({ tone: 'success', text }), error: (text: string) => setFlash({ tone: 'error', text }) };
}

// ---------------------------------------------------------------- pagination
export function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return <p className="px-1 text-xs text-[#374151]">{total} record{total === 1 ? '' : 's'}</p>;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 px-1">
      <p className="text-xs text-[#374151]">
        Page {page} of {totalPages} · {total} records
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)} icon={<ChevronLeft className="h-3.5 w-3.5" />}>
          Previous
        </Button>
        <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
          Next <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </nav>
  );
}

// ---------------------------------------------------------------- confirm dialog
interface ConfirmProps {
  isOpen: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  tone?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}

export function ConfirmDialog({ isOpen, title, message, confirmLabel = 'Confirm', tone = 'primary', loading, onConfirm, onClose, children }: ConfirmProps) {
  return (
    <Modal isOpen={isOpen} title={title} onClose={onClose} maxWidthClass="max-w-md">
      <div className="space-y-4">
        <div className="text-sm text-[#2D3A47]">{message}</div>
        {children}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- tooltips
/**
 * Small "?" icon with an accessible tooltip (hover, focus or tap; Esc closes).
 */
export function HelpTip({ text, label = 'More information' }: { text: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);
  return (
    <span ref={ref} className="relative inline-flex align-middle" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault();
          setOpen((v) => !v);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="rounded-full p-0.5 text-[#374151] hover:text-[#B46A72] cursor-help"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden />
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className="absolute left-1/2 top-full z-40 mt-1.5 w-64 -translate-x-1/2 rounded-lg bg-[#2D3A47] px-3 py-2 text-xs font-normal leading-relaxed text-white shadow-lg"
        >
          {text}
        </span>
      )}
    </span>
  );
}

/** Wraps any control with a hover/focus tooltip (used for important action buttons). */
export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocusCapture={() => setOpen(true)}
      onBlurCapture={() => setOpen(false)}
      aria-describedby={open ? id : undefined}
    >
      {children}
      {open && (
        <span id={id} role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-1.5 w-max max-w-xs -translate-x-1/2 rounded-lg bg-[#2D3A47] px-2.5 py-1.5 text-xs text-white shadow-lg">
          {text}
        </span>
      )}
    </span>
  );
}

// ---------------------------------------------------------------- misc
export function Tabs<T extends string>({ tabs, value, onChange, ariaLabel }: { tabs: Array<{ value: T; label: string; count?: number }>; value: T; onChange: (v: T) => void; ariaLabel: string }) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="flex flex-wrap gap-1 rounded-xl border border-[#E4DCCB] bg-white p-1">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          type="button"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
            value === t.value ? 'bg-[#2D3A47] text-white' : 'text-[#2D3A47] hover:bg-[#FFF7E6]'
          }`}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1.5 text-xs opacity-80">({t.count})</span>}
        </button>
      ))}
    </div>
  );
}

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wider text-[#374151]">{label}</dt>
      <dd className="mt-0.5 text-sm text-[#2D3A47]">{value ?? '—'}</dd>
    </div>
  );
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs text-[#374151]">
        <span>{label}</span>
        <span className="tabular-nums">
          {value}/{max} ({pct}%)
        </span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-[#E4DCCB]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="h-2 rounded-full bg-[#A8B58A]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
