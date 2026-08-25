import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, Search } from "lucide-react";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { EmptyState } from "@/components/ui-kit/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { api } from "@/services/api";

export const Route = createFileRoute("/_authenticated/activity")({
  head: () => ({
    meta: [
      { title: "Activity — GRUMA Asset Register" },
      { name: "description", content: "Activity workspace in the GRUMA enterprise asset register." },
      { property: "og:title", content: "Activity — GRUMA Asset Register" },
      { property: "og:description", content: "Activity workspace in the GRUMA enterprise asset register." },
    ],
  }),
  component: Page,
});

function Page() {
  const [term, setTerm] = useState("");
  const { data: activity = [], isLoading } = useQuery({ queryKey: ["activity"], queryFn: () => api.activity(200) });

  const filtered = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return activity.filter((entry) => {
      const haystack = [entry.action, entry.entity, entry.user_name, entry.asset_tag, entry.entity_id]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return !needle || haystack.includes(needle);
    });
  }, [activity, term]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Activity"
        description="Immutable audit trail for asset lifecycle actions and system events."
        actions={
          <Input
            placeholder="Search activities"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            className="max-w-xs"
          />
        }
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Events captured</p>
          <p className="mt-2 text-3xl font-semibold">{activity.length}</p>
        </div>
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Showing</p>
          <p className="mt-2 text-3xl font-semibold">{filtered.length}</p>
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
            icon={Activity}
            title="No matching activity"
            description="Try a broader search term or return later when more events are recorded."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Asset tag</TableHead>
                <TableHead className="hidden lg:table-cell">Details</TableHead>
                <TableHead className="hidden xl:table-cell text-right">When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="font-medium">{entry.action}</TableCell>
                  <TableCell>{entry.entity}</TableCell>
                  <TableCell>{entry.user_name ?? "System"}</TableCell>
                  <TableCell>{entry.asset_tag ?? "—"}</TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">{entry.entity_id ?? "—"}</TableCell>
                  <TableCell className="hidden xl:table-cell text-right text-sm text-muted-foreground">{new Date(entry.created_at).toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
