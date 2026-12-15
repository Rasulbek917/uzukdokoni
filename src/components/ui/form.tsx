'use client';
import { useTranslations } from 'next-intl';
import { useId, type ReactNode } from 'react';
import { maskPhone } from '@/lib/phone';

interface ControlProps {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

/** Yorliq va xato matni bilan maydon. `error` — `errors` bo'limidagi kalit. */
export function Field({ label, error, hint, className, children }: { label: string; error?: string | undefined; hint?: string | undefined; className?: string; children: (props: ControlProps) => ReactNode }) {
  const id = useId();
  const t = useTranslations('errors');
  const note = error ?? hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm text-muted">{label}</label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && (
        <p id={`${id}-note`} role={error ? 'alert' : undefined} className={error ? 'mt-1.5 text-[0.8125rem] text-danger' : 'mt-1.5 text-[0.8125rem] text-muted'}>
          {error ? (t.has(error as 'required') ? t(error as 'required') : t('validation')) : hint}
        </p>
      )}
    </div>
  );
}

export function PhoneInput({ value, onChange, ...props }: { value: string; onChange: (value: string) => void; onBlur?: () => void; disabled?: boolean } & Partial<ControlProps>) {
  return (
    <input
      {...props} type="tel" inputMode="tel" autoComplete="tel" placeholder="+998 90 123 45 67" className="field tabular-nums"
      value={value ? maskPhone(value) : ''}
      onFocus={() => !value && onChange('+998 ')}
      onChange={(event) => onChange(maskPhone(event.target.value))}
    />
  );
}
