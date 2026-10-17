import type { InputHTMLAttributes } from 'react';

export function TextField({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full rounded-lg bg-field px-4 py-3 text-sm outline-none placeholder:text-muted focus:ring-2 focus:ring-brand/30 ${className}`}
      {...rest}
    />
  );
}
