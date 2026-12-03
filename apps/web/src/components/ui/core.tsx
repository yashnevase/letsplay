/** Shared controls and recoverable query states. */
import type { ButtonHTMLAttributes, ReactNode } from "react";
export function Button({
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={"button " + className} {...props}>
      {children}
    </button>
  );
}
export function IconButton({
  label,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <Button aria-label={label} {...props}>
      {children}
    </Button>
  );
}
export function Chip({ children }: { children: ReactNode }) {
  return <span className="chip">{children}</span>;
}
export function Badge({ children }: { children: ReactNode }) {
  return <span className="chip capitalize">{children}</span>;
}
export function Card({ children }: { children: ReactNode }) {
  return <article className="panel stack">{children}</article>;
}
export function Avatar({ name, src }: { name: string; src?: string | null }) {
  return src ? (
    <img
      src={src}
      width={48}
      height={48}
      alt=""
      loading="lazy"
      className="h-12 w-12 rounded-full object-cover"
    />
  ) : (
    <span aria-hidden="true" className="chip h-12 w-12 justify-center">
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}
export function Skeleton() {
  return (
    <div className="stack" role="status" aria-label="Loading">
      {[1, 2, 3].map((n) => (
        <div key={n} className="skeleton" />
      ))}
    </div>
  );
}
export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="panel muted">{children}</div>;
}
export function Toast({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="panel" style={{ color: "var(--danger)" }}>
      {children}
    </p>
  );
}
export function QueryState({
  query,
  empty,
  children,
}: {
  query: { isPending: boolean; isError: boolean; refetch: () => unknown };
  empty?: ReactNode;
  children: ReactNode;
}) {
  if (query.isPending) return <Skeleton />;
  if (query.isError)
    return (
      <div className="stack">
        <Toast>We couldn’t load this right now.</Toast>
        <Button onClick={() => void query.refetch()}>Try again</Button>
      </div>
    );
  return empty ? <EmptyState>{empty}</EmptyState> : <>{children}</>;
}
export function ProgressBar({ value, max }: { value: number; max: number }) {
  return (
    <progress
      aria-label="Places filled"
      className="w-full accent-[var(--accent)]"
      value={value}
      max={max}
    />
  );
}
export function StatCard({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <Card>
      <span className="muted">{label}</span>
      <strong className="subhead">{value}</strong>
    </Card>
  );
}
export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="panel grid gap-3 sm:grid-cols-3">{children}</div>;
}
export function TestModeBanner() {
  return (
    <p className="rounded-xl bg-amber-100 p-3 font-semibold text-amber-950">
      TEST MODE — no real money
    </p>
  );
}
