import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand",
  loading,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  tone?: "brand" | "emerald" | "cyan" | "warning" | "danger" | "muted";
  loading?: boolean;
}) {
  const tones: Record<string, string> = {
    brand: "bg-primary/10 text-primary",
    emerald: "bg-emerald/12 text-emerald",
    cyan: "bg-cyan/15 text-cyan",
    warning: "bg-warning/18 text-warning-foreground",
    danger: "bg-destructive/10 text-destructive",
    muted: "bg-muted text-muted-foreground",
  };

  return (
    <div className="card-elevated animate-rise group p-4 transition-shadow hover:shadow-elevated">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <span className={cn("grid h-9 w-9 place-items-center rounded-lg transition-transform group-hover:scale-105", tones[tone])}>
          <Icon className="h-4.5 w-4.5" strokeWidth={2} />
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-20" />
      ) : (
        <p className="mt-2 font-display text-2xl font-semibold tabular-nums">{value}</p>
      )}
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}