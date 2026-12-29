import { cn } from "@/lib/utils";

export function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("overflow-hidden rounded-xl bg-card shadow-lift ring-1 ring-border", className)}>{children}</div>;
}
