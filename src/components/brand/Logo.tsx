import { cn } from "@/lib/utils";
import { ORG } from "@/lib/constants";

export function Logo({ className, subtitle = true }: { className?: string; subtitle?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center bg-white shadow-sm",
        subtitle ? "rounded-lg border border-slate-200/80 px-2 py-1" : "rounded-md p-1",
        className,
      )}
    >
      <img
        src={subtitle ? "/gruma-system-logo.png" : "/gruma-favicon.png"}
        alt={`${ORG.legalName} logo`}
        className={cn(
          "object-contain",
          subtitle ? "h-11 w-auto max-w-full" : "h-9 w-9 shrink-0",
        )}
      />
    </div>
  );
}
