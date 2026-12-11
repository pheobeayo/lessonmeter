import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn, statusLabel } from "@/lib/utils";
import type { SessionStatus } from "@/lib/api";

const buttonStyles = {
  primary: "bg-biro text-white hover:bg-biro-deep disabled:bg-biro/50",
  secondary: "bg-sheet text-graphite ring-1 ring-rule hover:ring-graphite/40 disabled:text-muted",
  danger: "bg-sheet text-margin ring-1 ring-margin/40 hover:bg-margin hover:text-white disabled:opacity-50",
} as const;

type Variant = keyof typeof buttonStyles;

const base =
  "inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] px-4 py-2.5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed";

export function Button({ variant = "primary", className, ...props }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={cn(base, buttonStyles[variant], className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cn(base, buttonStyles[variant], className)} {...props} />;
}

const statusStyles: Record<SessionStatus, string> = {
  created: "bg-rule/60 text-graphite",
  active: "bg-ok/12 text-ok",
  paused: "bg-[#f3e6c4] text-[#7a5a12]",
  ended: "bg-graphite/8 text-muted",
};

export function StatusBadge({ status, className }: { status: SessionStatus; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium", statusStyles[status], className)}>
      {statusLabel[status]}
    </span>
  );
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("rounded-[var(--radius-panel)] bg-sheet p-5 ring-1 ring-rule sm:p-6", className)}>{children}</section>;
}
