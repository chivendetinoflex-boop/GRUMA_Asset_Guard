import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileBarChart } from "lucide-react";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { StatCard } from "@/components/ui-kit/StatCard";
import { EmptyState } from "@/components/ui-kit/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/services/api";
import { formatCompactCurrency, netBookValue } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({
    meta: [
      { title: "Reports — GRUMA Asset Register" },
      { name: "description", content: "Reports workspace in the GRUMA enterprise asset register." },
      { property: "og:title", content: "Reports — GRUMA Asset Register" },
      { property: "og:description", content: "Reports workspace in the GRUMA enterprise asset register." },
    ],
  }),
  component: Page,
});

function Page() {
  const { data: assets = [], isLoading } = useQuery({ queryKey: ["assets"], queryFn: api.assets });

  const totalCost = useMemo(() => assets.reduce((sum, asset) => sum + Number(asset.purchase_cost ?? 0), 0), [assets]);
  const totalNbv = useMemo(() => assets.reduce((sum, asset) => sum + netBookValue(asset), 0), [assets]);
  const byStatus = useMemo(
    () =>
      Object.entries(
        assets.reduce<Record<string, number>>((counts, asset) => {
          counts[asset.status] = (counts[asset.status] ?? 0) + 1;
          return counts;
        }, {}),
      ),
    [assets],
  );

  return (
    <div className="space-y-5">
      <PageHeader title="Reports" description="Operational reports for assets, cost and lifecycle status." />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total assets" value={assets.length} icon={FileBarChart} tone="brand" loading={isLoading} />
        <StatCard label="Portfolio cost" value={formatCompactCurrency(totalCost)} icon={FileBarChart} tone="cyan" loading={isLoading} />
        <StatCard label="Net book value" value={formatCompactCurrency(totalNbv)} icon={FileBarChart} tone="emerald" loading={isLoading} />
        <StatCard label="Active statuses" value={byStatus.length} icon={FileBarChart} tone="warning" loading={isLoading} />
      </div>

      <section className="card-elevated p-5">
        <h2 className="text-sm font-semibold">Assets by status</h2>
        {isLoading ? (
          <Skeleton className="mt-4 h-48 w-full" />
        ) : byStatus.length === 0 ? (
          <EmptyState icon={FileBarChart} title="No report data" description="Register assets to see live status summaries." />
        ) : (
          <Table className="mt-4">
            <TableHeader>
              <TableRow>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Count</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {byStatus.map(([status, count]) => (
                <TableRow key={status}>
                  <TableCell>{STATUS_LABELS[status as keyof typeof STATUS_LABELS] ?? status}</TableCell>
                  <TableCell className="text-right font-medium">{count}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
