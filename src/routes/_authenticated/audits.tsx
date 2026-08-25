import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck, Search } from "lucide-react";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { EmptyState } from "@/components/ui-kit/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { api } from "@/services/api";
import { AUDIT_RESULT_LABELS } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/audits")({
  head: () => ({
    meta: [
      { title: "Audits — GRUMA Asset Register" },
      { name: "description", content: "Audits workspace in the GRUMA enterprise asset register." },
      { property: "og:title", content: "Audits — GRUMA Asset Register" },
      { property: "og:description", content: "Audits workspace in the GRUMA enterprise asset register." },
    ],
  }),
  component: Page,
});

function Page() {
  const [term, setTerm] = useState("");
  const { data: audits = [], isLoading } = useQuery({ queryKey: ["audits"], queryFn: () => api.audits() });

  const filtered = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return audits.filter((audit) => {
      const haystack = [
        audit.asset?.asset_tag,
        audit.asset?.name,
        audit.actual_location?.name,
        audit.remarks,
        AUDIT_RESULT_LABELS[audit.result],
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return !needle || haystack.includes(needle);
    });
  }, [audits, term]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audits"
        description="Review completed audit checks and asset location findings."
        actions={
          <Input
            placeholder="Search audits"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            className="max-w-xs"
          />
        }
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Total audit records</p>
          <p className="mt-2 text-3xl font-semibold">{audits.length}</p>
        </div>
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Last audit</p>
          <p className="mt-2 text-3xl font-semibold">
            {audits.length ? new Date(audits[0]!.audit_date).toLocaleDateString() : "—"}
          </p>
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
            icon={ClipboardCheck}
            title="No audit records"
            description="Create audit checks from the asset detail page to populate this list."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Asset</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Actual location</TableHead>
                <TableHead className="hidden lg:table-cell">Remarks</TableHead>
                <TableHead className="text-right">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((audit) => (
                <TableRow key={audit.id}>
                  <TableCell>{audit.asset?.asset_tag ?? "—"}</TableCell>
                  <TableCell>{AUDIT_RESULT_LABELS[audit.result]}</TableCell>
                  <TableCell className="hidden md:table-cell">{audit.actual_location?.name ?? "Expected"}</TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">{audit.remarks ?? "—"}</TableCell>
                  <TableCell className="text-right text-sm text-muted-foreground">{new Date(audit.audit_date).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
