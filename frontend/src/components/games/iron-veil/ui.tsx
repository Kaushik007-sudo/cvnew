"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

export function MenuButton({
  primary,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`flex w-full items-center justify-between gap-4 rounded-md px-5 py-3 text-left font-display text-base font-extrabold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-amber-300 disabled:cursor-not-allowed disabled:opacity-40 ${
        primary
          ? "bg-amber-500 text-neutral-950 hover:bg-amber-400"
          : "bg-[#d9d6c8]/10 text-[#ece9dc] hover:bg-[#d9d6c8]/20"
      } ${className}`}
    />
  );
}

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<[T, string]>;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          onClick={() => onChange(id)}
          className={`rounded px-3.5 py-2 text-sm font-bold outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
            id === value
              ? "bg-amber-500 text-neutral-950"
              : "bg-[#d9d6c8]/10 text-[#ece9dc] hover:bg-[#d9d6c8]/20"
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** A full-screen panel over the slowly moving view of the base. */
export function Screen({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div
      role="dialog"
      aria-label={label}
      className="absolute inset-0 overflow-y-auto overscroll-contain bg-[#0b0f0d]/80 text-[#ece9dc]"
    >
      <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col px-5 py-6 sm:px-10 sm:py-10">
        {children}
      </div>
    </div>
  );
}

export function clock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
