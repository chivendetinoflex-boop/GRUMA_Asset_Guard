import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui-kit/EmptyState";
import { Boxes } from "lucide-react";

export type LifecycleRow = {
  id: string;
  assetId: string | null;
  assetTag: string;
  assetName: string;
  primary: string;
  secondary: string;
  meta?: ReactNode;
};

export function LifecyclePage({
  title,
  description,
  rows,
  loading,
}: {
  title: string;
  description: string;
  rows: LifecycleRow[];
  loading: boolean;
}) {
  return (
    <div className="space-y-5">
      <PageHeader title={title} description={description} />
      <div className="card-elevated divide-y divide-border">
        {loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Boxes}
            title="No records yet"
            description="Records are created from an asset page using the lifecycle actions."
          />
        ) : (
          rows.map((row) => (
            <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                {row.assetId ? (
                  <Link
                    to="/assets/$assetId"
                    params={{ assetId: row.assetId }}
                    className="block truncate text-sm font-medium hover:text-primary"
                  >
                    {row.assetName}
                  </Link>
                ) : (
                  <p className="truncate text-sm font-medium">{row.assetName}</p>
                )}
                <p className="truncate font-mono text-xs text-muted-foreground">{row.assetTag}</p>
              </div>
              <div className="min-w-0 flex-1 sm:px-6">
                <p className="truncate text-sm">{row.primary}</p>
                <p className="truncate text-xs text-muted-foreground">{row.secondary}</p>
              </div>
              {row.meta}
            </div>
          ))
        )}
      </div>
    </div>
  );
}