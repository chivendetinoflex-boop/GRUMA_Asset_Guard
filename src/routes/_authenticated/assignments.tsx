import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, UserCheck } from "lucide-react";
import { notify } from "@/lib/notifications";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { EmptyState } from "@/components/ui-kit/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { selectClass, Field } from "@/components/assets/AssetActions";
import { api } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/_authenticated/assignments")({
  head: () => ({
    meta: [
      { title: "Assignments — GRUMA Asset Register" },
      {
        name: "description",
        content: "Assignments workspace in the GRUMA enterprise asset register.",
      },
      { property: "og:title", content: "Assignments — GRUMA Asset Register" },
      {
        property: "og:description",
        content: "Assignments workspace in the GRUMA enterprise asset register.",
      },
    ],
  }),
  component: Page,
});

type Assignment = {
  id: string;
  employee_id?: string | null;
  assigned_date: string;
  returned_date?: string | null;
  acceptance_status?: string | null;
  notes?: string | null;
  asset?: { asset_tag?: string; name?: string } | null;
  employee?: { full_name?: string } | null;
  department?: { name?: string } | null;
};

function Page() {
  const [term, setTerm] = useState("");
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [assignForm, setAssignForm] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();
  const { profile, hasRole } = useAuth();
  const canOverseeAll = hasRole("system_admin", "ict_admin", "SYSTEM_ADMINISTRATOR", "SUPER_USER");
  const { data: assets = [] } = useQuery({
    queryKey: ["assets"],
    queryFn: api.assets,
    enabled: canOverseeAll && assignDialogOpen,
  });
  const { data: people = [] } = useQuery({
    queryKey: ["people"],
    queryFn: api.people,
    enabled: canOverseeAll && assignDialogOpen,
  });
  const { data: departments = [] } = useQuery({
    queryKey: ["departments"],
    queryFn: api.departments,
    enabled: canOverseeAll && assignDialogOpen,
  });
  const { data: locations = [] } = useQuery({
    queryKey: ["locations"],
    queryFn: api.locations,
    enabled: canOverseeAll && assignDialogOpen,
  });
  const { data: assignments = [], isLoading } = useQuery({
    queryKey: ["assignments", profile?.id],
    queryFn: () => api.assignments(),
    enabled: !!profile,
  });
  const accept = useMutation({
    mutationFn: (assignmentId: string) => api.acceptAssignment(assignmentId),
    onSuccess: async () => {
      notify.success("Assignment accepted");
      await queryClient.invalidateQueries({ queryKey: ["assignments"] });
    },
    onError: (error: Error) => notify.error(error.message),
  });
  const reject = useMutation({
    mutationFn: (assignmentId: string) => api.rejectAssignment(assignmentId),
    onSuccess: async () => {
      notify.success("Assignment rejected");
      await queryClient.invalidateQueries({ queryKey: ["assignments"] });
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      await queryClient.invalidateQueries({ queryKey: ["assets"] });
    },
    onError: (error: Error) => notify.error(error.message),
  });
  const assign = useMutation({
    mutationFn: () => {
      if (!assignForm.asset_id || !assignForm.employee_id) {
        throw new Error("Select an available asset and employee");
      }
      return api.assign(assignForm.asset_id, assignForm);
    },
    onSuccess: async () => {
      notify.success("Asset assigned; custody acceptance requested");
      setAssignDialogOpen(false);
      setAssignForm({});
      await queryClient.invalidateQueries({ queryKey: ["assignments"] });
      await queryClient.invalidateQueries({ queryKey: ["assets"] });
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error: Error) => notify.error(error.message),
  });

  const filtered = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return assignments.filter((assignment) => {
      const haystack = [
        assignment.asset?.asset_tag,
        assignment.asset?.name,
        assignment.employee?.full_name,
        assignment.department?.name,
        assignment.notes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return !needle || haystack.includes(needle);
    });
  }, [assignments, term]);

  const isOpen = (assignment: Assignment) => !assignment.returned_date;
  const isPending = (assignment: Assignment) =>
    assignment.acceptance_status === "PENDING_ACCEPTANCE";

  return (
    <div className="space-y-5">
      <PageHeader
        title={canOverseeAll ? "All assignments" : "My assets"}
        description={
          canOverseeAll
            ? "Oversee asset custody assignments across the organisation."
            : "View the assets currently assigned to you and accept pending custody."
        }
        actions={
          <div className="flex flex-wrap justify-end gap-2">
            <Input
              placeholder="Search assignments"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              className="max-w-xs"
            />
            {canOverseeAll ? (
              <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
                <DialogTrigger asChild>
                  <Button>Assign available asset</Button>
                </DialogTrigger>
                <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Assign available asset</DialogTitle>
                    <DialogDescription>
                      The selected employee will receive a notification to accept custody.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3">
                    <Field label="Available asset">
                      <select
                        className={selectClass}
                        value={assignForm.asset_id ?? ""}
                        onChange={(event) => setAssignForm({ ...assignForm, asset_id: event.target.value })}
                      >
                        <option value="">Select asset</option>
                        {assets.filter((asset) => asset.status === "available").map((asset) => (
                          <option key={asset.id} value={asset.id}>
                            {asset.asset_tag} · {asset.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Employee">
                      <select
                        className={selectClass}
                        value={assignForm.employee_id ?? ""}
                        onChange={(event) => setAssignForm({ ...assignForm, employee_id: event.target.value })}
                      >
                        <option value="">Select employee</option>
                        {people.filter((person) => person.is_active).map((person) => (
                          <option key={person.id} value={person.id}>
                            {person.full_name || person.email}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Department">
                      <select
                        className={selectClass}
                        value={assignForm.department_id ?? ""}
                        onChange={(event) => setAssignForm({ ...assignForm, department_id: event.target.value })}
                      >
                        <option value="">Keep asset department</option>
                        {departments.map((department) => (
                          <option key={department.id} value={department.id}>{department.name}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Office location">
                      <select
                        className={selectClass}
                        value={assignForm.location_id ?? ""}
                        onChange={(event) => setAssignForm({ ...assignForm, location_id: event.target.value })}
                      >
                        <option value="">Keep asset location</option>
                        {locations.map((location) => (
                          <option key={location.id} value={location.id}>{location.name}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Expected return date">
                      <Input
                        type="date"
                        value={assignForm.expected_return_date ?? ""}
                        onChange={(event) => setAssignForm({ ...assignForm, expected_return_date: event.target.value })}
                      />
                    </Field>
                    <Field label="Notes">
                      <Textarea
                        rows={2}
                        value={assignForm.notes ?? ""}
                        onChange={(event) => setAssignForm({ ...assignForm, notes: event.target.value })}
                      />
                    </Field>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setAssignDialogOpen(false)}>Cancel</Button>
                    <Button onClick={() => assign.mutate()} disabled={assign.isPending}>
                      {assign.isPending ? "Assigning..." : "Assign asset"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Active assignments</p>
          <p className="mt-2 text-3xl font-semibold">{assignments.filter(isOpen).length}</p>
        </div>
        <div className="card-elevated p-4">
          <p className="text-sm font-semibold">Returned assignments</p>
          <p className="mt-2 text-3xl font-semibold">
            {assignments.filter((row) => !isOpen(row)).length}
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
            icon={UserCheck}
            title="No assignments"
            description="Assign assets from the asset detail page to begin tracking custody."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Asset</TableHead>
                <TableHead>Custodian</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden lg:table-cell">Assigned</TableHead>
                <TableHead className="hidden xl:table-cell">Returned</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((assignment) => (
                <TableRow key={assignment.id}>
                  <TableCell>{assignment.asset?.asset_tag ?? "—"}</TableCell>
                  <TableCell>{assignment.employee?.full_name ?? "Unassigned"}</TableCell>
                  <TableCell>{assignment.department?.name ?? "—"}</TableCell>
                  <TableCell>
                    {isOpen(assignment)
                      ? isPending(assignment)
                        ? "Pending acceptance"
                        : "Accepted"
                      : "Returned"}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                    {new Date(assignment.assigned_date).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="hidden xl:table-cell text-sm text-muted-foreground">
                    {assignment.returned_date
                      ? new Date(assignment.returned_date).toLocaleDateString()
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {isPending(assignment) && assignment.employee_id === profile?.id ? (
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          onClick={() => accept.mutate(assignment.id)}
                          disabled={accept.isPending || reject.isPending}
                        >
                          Accept
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (window.confirm("Reject this asset assignment? The asset will become available again.")) {
                              reject.mutate(assignment.id);
                            }
                          }}
                          disabled={accept.isPending || reject.isPending}
                        >
                          Reject
                        </Button>
                      </div>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
