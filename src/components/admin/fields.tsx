import type { ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';
import { cardCls, errorCls, hintCls, labelCls } from './styles';

/** A titled group of fields (one card per topic). */
export function FormCard({ title, hint, children, id }: { title: string; hint?: string; children: ReactNode; id?: string }) {
  return (
    <section aria-labelledby={id} className={`${cardCls} flex flex-col gap-5 p-5 sm:p-6`}>
      <header className="flex flex-col gap-1">
        <h2 id={id} className="text-base leading-heading font-bold text-fg">
          {title}
        </h2>
        {hint && <p className={hintCls}>{hint}</p>}
      </header>
      {children}
    </section>
  );
}

type FieldProps = {
  label: string;
  htmlFor?: string;
  hint?: string;
  optional?: string;
  error?: string;
  children: ReactNode;
  className?: string;
};

/** Label + control + hint/error, wired for screen readers through ids on the control. */
export function Field({ label, htmlFor, hint, optional, error, children, className = '' }: FieldProps) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <label htmlFor={htmlFor} className={labelCls}>
        {label}
        {optional && <span className="ms-1.5 text-xs font-normal text-muted">({optional})</span>}
      </label>
      {children}
      {error ? <FieldError id={htmlFor ? `${htmlFor}-error` : undefined} message={error} /> : hint ? <p className={hintCls}>{hint}</p> : null}
    </div>
  );
}

export function FieldError({ message, id }: { message: string; id?: string }) {
  return (
    <p id={id} className={`${errorCls} flex items-center gap-1.5`} role="alert">
      <CircleAlert size={14} strokeWidth={2} aria-hidden="true" />
      {message}
    </p>
  );
}
