import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, ArrowLeftRight } from "lucide-react";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { EmptyState } from "@/components/ui-kit/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { api } from "@/services/api";

export const Route = createFileRoute("/_authenticated/transfers")({
  head: () => ({
    meta: [
      { title: "Transfers — GRUMA Asset Register" },
      { name: "description", content: "Transfers workspace in the GRUMA enterprise asset register." },
      { property: "og:title", content: "Transfers — GRUMA Asset Register" },
      { property: "og:description", content: "Transfers workspace in the GRUMA enterprise asset register." },
    ],
  }),
  component: Page,
});

function Page() {
  const [term, setTerm] = useState("");
  const { data: transfers = [], isLoading } = useQuery({ queryKey: ["transfers"], queryFn: () => api.transfers() });

  const filtered = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return transfers.filter((transfer) => {
      const haystack = [
        transfer.asset?.asset_tag,
        transfer.asset?.name,
        transfer.from_employee?.full_name,
        transfer.to_employee?.full_name,
        transfer.from_department?.name,
        transfer.to_department?.name,
        transfer.reason,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return !needle || haystack.includes(needle);
    });
  }, [transfers, term]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transfers"
        description="View asset transfers between departments, locations and custodians."
        actions={
          <Input
            placeholder="Search transfers"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            className="max-w-xs"
          />
        }
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Total transfers</p>
          <p className="mt-2 text-3xl font-semibold">{transfers.length}</p>
        </div>
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Recent transfers</p>
          <p className="mt-2 text-3xl font-semibold">{Math.min(transfers.length, 5)}</p>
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
            icon={ArrowLeftRight}
            title="No transfers yet"
            description="Transfer assets from the asset detail page to begin tracking movement."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Asset</TableHead>
                <TableHead className="hidden md:table-cell">From</TableHead>
                <TableHead className="hidden md:table-cell">To</TableHead>
                <TableHead className="hidden lg:table-cell">Reason</TableHead>
                <TableHead className="text-right">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((transfer) => (
                <TableRow key={transfer.id}>
                  <TableCell>{transfer.asset?.asset_tag ?? "—"}</TableCell>
                  <TableCell className="hidden md:table-cell">
                    {transfer.from_employee?.full_name ?? transfer.from_department?.name ?? transfer.from_location?.name ?? "—"}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {transfer.to_employee?.full_name ?? transfer.to_department?.name ?? transfer.to_location?.name ?? "—"}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">{transfer.reason ?? "—"}</TableCell>
                  <TableCell className="text-right text-sm text-muted-foreground">{new Date(transfer.transfer_date).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
