'use client';
import { useEffect, useRef } from 'react';

interface Props {
  label: string;
  value: string;
  error: string | null;
  busy: boolean;
  onChange: (value: string) => void;
  onFull: (value: string) => void;
}

/** 6 xonali kod: oxirgi raqam kiritilishi bilan o'zi yuboriladi. */
export function CodeInput({ label, value, error, busy, onChange, onFull }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  useEffect(() => {
    if (error) ref.current?.focus();
  }, [error]);
  return (
    <div>
      <label htmlFor="otp" className="mb-1.5 block text-sm text-muted">{label}</label>
      <input
        ref={ref} id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={value} aria-invalid={Boolean(error)} aria-describedby="otp-error"
        onChange={(event) => {
          const next = event.target.value.replace(/\D/g, '').slice(0, 6);
          onChange(next);
          if (next.length === 6 && !busy) onFull(next);
        }}
        className="field text-center text-2xl tracking-[0.5em] tabular-nums"
      />
      <p id="otp-error" role="alert" className="mt-1.5 text-[0.8125rem] text-danger empty:hidden">{error}</p>
    </div>
  );
}
