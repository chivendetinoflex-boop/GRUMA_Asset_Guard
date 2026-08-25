import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Hammer } from "lucide-react";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { EmptyState } from "@/components/ui-kit/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { api } from "@/services/api";
import { formatCurrency } from "@/lib/format";
import { REPAIR_STATUS_LABELS } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/repairs")({
  head: () => ({
    meta: [
      { title: "Repairs — GRUMA Asset Register" },
      { name: "description", content: "Repairs workspace in the GRUMA enterprise asset register." },
      { property: "og:title", content: "Repairs — GRUMA Asset Register" },
      { property: "og:description", content: "Repairs workspace in the GRUMA enterprise asset register." },
    ],
  }),
  component: Page,
});

function Page() {
  const [term, setTerm] = useState("");
  const { data: repairs = [], isLoading } = useQuery({ queryKey: ["repairs"], queryFn: () => api.repairs() });

  const filtered = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return repairs.filter((repair) => {
      const haystack = [
        repair.asset?.asset_tag,
        repair.asset?.name,
        repair.fault_description,
        repair.repair_company,
        repair.remarks,
        REPAIR_STATUS_LABELS[repair.status],
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return !needle || haystack.includes(needle);
    });
  }, [repairs, term]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Repairs"
        description="Track repair jobs, vendors and asset service status."
        actions={
          <Input
            placeholder="Search repairs"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            className="max-w-xs"
          />
        }
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Repair records</p>
          <p className="mt-2 text-3xl font-semibold">{repairs.length}</p>
        </div>
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Open repairs</p>
          <p className="mt-2 text-3xl font-semibold">{repairs.filter((repair) => repair.status === "in_progress").length}</p>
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
            icon={Hammer}
            title="No repair records"
            description="Add repair entries from an asset to populate this register."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Asset</TableHead>
                <TableHead>Fault</TableHead>
                <TableHead className="hidden md:table-cell">Vendor</TableHead>
                <TableHead className="hidden lg:table-cell text-right">Cost</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Reported</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((repair) => (
                <TableRow key={repair.id}>
                  <TableCell>{repair.asset?.asset_tag ?? "—"}</TableCell>
                  <TableCell>{repair.fault_description ?? "—"}</TableCell>
                  <TableCell className="hidden md:table-cell">{repair.repair_company ?? "—"}</TableCell>
                  <TableCell className="hidden lg:table-cell text-right">{formatCurrency(Number(repair.repair_cost ?? 0))}</TableCell>
                  <TableCell>{REPAIR_STATUS_LABELS[repair.status]}</TableCell>
                  <TableCell className="text-right text-sm text-muted-foreground">{new Date(repair.reported_date).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
