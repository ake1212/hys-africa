import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { TrackSlug } from "@/config/brand";

type ButtonVariant = "primary" | "secondary" | "ghost" | "accent";

const buttonBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors";
const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-brand text-white hover:bg-brand-strong",
  secondary: "border border-line bg-surface text-ink hover:border-brand hover:text-brand",
  ghost: "text-brand hover:bg-brand-soft",
  accent: "bg-accent text-ink hover:bg-white",
};

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return (
    <Link
      {...props}
      className={`${buttonBase} ${buttonVariants[variant]} ${className}`}
    />
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl border border-line bg-surface p-5 ${className}`}>
      {children}
    </div>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">
      {children}
    </p>
  );
}

const trackColor: Record<TrackSlug, string> = {
  agriculture: "bg-track-agriculture",
  digital: "bg-track-digital",
  energy: "bg-track-energy",
};

export function TrackDot({ slug }: { slug: TrackSlug }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${trackColor[slug]}`}
    />
  );
}

export function TrackBar({ slug }: { slug: TrackSlug }) {
  return <span aria-hidden="true" className={`block h-1.5 w-full rounded-full ${trackColor[slug]}`} />;
}

export function Container({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`mx-auto w-full max-w-5xl px-4 sm:px-6 ${className}`}>{children}</div>;
}
