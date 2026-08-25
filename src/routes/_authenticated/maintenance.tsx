import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Wrench } from "lucide-react";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { EmptyState } from "@/components/ui-kit/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { api } from "@/services/api";
import { formatCurrency } from "@/lib/format";
import { MAINTENANCE_STATUS_LABELS } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/maintenance")({
  head: () => ({
    meta: [
      { title: "Maintenance — GRUMA Asset Register" },
      { name: "description", content: "Maintenance workspace in the GRUMA enterprise asset register." },
      { property: "og:title", content: "Maintenance — GRUMA Asset Register" },
      { property: "og:description", content: "Maintenance workspace in the GRUMA enterprise asset register." },
    ],
  }),
  component: Page,
});

function Page() {
  const [term, setTerm] = useState("");
  const { data: maintenance = [], isLoading } = useQuery({ queryKey: ["maintenance"], queryFn: () => api.maintenance() });

  const filtered = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return maintenance.filter((record) => {
      const haystack = [
        record.asset?.asset_tag,
        record.asset?.name,
        record.vendor,
        record.technician,
        record.notes,
        MAINTENANCE_STATUS_LABELS[record.status],
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return !needle || haystack.includes(needle);
    });
  }, [maintenance, term]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Maintenance"
        description="View maintenance schedules, service providers and completed work."
        actions={
          <Input
            placeholder="Search maintenance"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            className="max-w-xs"
          />
        }
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Maintenance records</p>
          <p className="mt-2 text-3xl font-semibold">{maintenance.length}</p>
        </div>
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Pending service</p>
          <p className="mt-2 text-3xl font-semibold">{maintenance.filter((record) => record.status === "scheduled").length}</p>
        </div>
      </div>

      <div className="card-elevated overflow-hidden">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Wrench}
            title="No maintenance records"
            description="Create maintenance entries from the asset detail page to track service history."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Asset</TableHead>
                <TableHead>Vendor</TableHead>
                <TableHead className="hidden md:table-cell">Technician</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden lg:table-cell text-right">Cost</TableHead>
                <TableHead className="text-right">Service date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((record) => (
                <TableRow key={record.id}>
                  <TableCell>{record.asset?.asset_tag ?? "—"}</TableCell>
                  <TableCell>{record.vendor ?? "—"}</TableCell>
                  <TableCell className="hidden md:table-cell">{record.technician ?? "—"}</TableCell>
                  <TableCell>{MAINTENANCE_STATUS_LABELS[record.status]}</TableCell>
                  <TableCell className="hidden lg:table-cell text-right">{formatCurrency(Number(record.cost ?? 0))}</TableCell>
                  <TableCell className="text-right text-sm text-muted-foreground">{new Date(record.service_date).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
