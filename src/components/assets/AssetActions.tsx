import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notifications";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { api, type AssetRow } from "@/services/api";

type Kind = "assign" | "transfer" | "maintenance" | "repair" | "audit";

const TITLES: Record<Kind, string> = {
  assign: "Assign asset",
  transfer: "Transfer asset",
  maintenance: "Log maintenance",
  repair: "Log repair",
  audit: "Record audit check",
};

export function AssetActionDialog({
  asset,
  kind,
  trigger,
}: {
  asset: AssetRow;
  kind: Kind;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();

  const { data: people = [] } = useQuery({
    queryKey: ["people"],
    queryFn: api.people,
    enabled: open,
  });
  const { data: departments = [] } = useQuery({
    queryKey: ["departments"],
    queryFn: api.departments,
    enabled: open,
  });
  const { data: locations = [] } = useQuery({
    queryKey: ["locations"],
    queryFn: api.locations,
    enabled: open,
  });
  const { data: requests = [] } = useQuery({
    queryKey: ["requests"],
    queryFn: () => api.requests(),
    enabled: open && kind === "assign",
  });
  const openMatchingRequests = requests.filter((request) => {
    if (request.request_type !== "ASSET_REQUISITION") return false;
    if (["COMPLETED", "REJECTED", "ADMIN_REJECTED"].includes(request.status)) return false;
    const requestedAsset = String(
      request.requested_asset ?? request.requestedAsset ?? "",
    ).toLowerCase();
    const assetName = String(asset.name ?? "").toLowerCase();
    return requestedAsset.includes(assetName) || assetName.includes(requestedAsset);
  });

  const set = (key: string) => (event: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const selectRequest = (event: { target: { value: string } }) => {
    const requestId = event.target.value;
    const request = openMatchingRequests.find((item) => item.id === requestId);
    setForm((prev) => ({
      ...prev,
      request_id: requestId,
      employee_id: request?.originator?.id ?? "",
      department_id: request?.department_id ?? request?.departmentId ?? "",
    }));
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (kind === "assign") {
        await api.assign(asset.id, {
          ...form,
          assigned_date: form["assigned_date"] || new Date().toISOString().slice(0, 10),
        });
      } else if (kind === "transfer") {
        await api.transfer(asset.id, {
          ...form,
          transfer_date: form["transfer_date"] || new Date().toISOString().slice(0, 10),
        });
      } else if (kind === "maintenance") {
        await api.addMaintenance(asset.id, {
          ...form,
          service_date: form["service_date"] || new Date().toISOString().slice(0, 10),
        });
      } else if (kind === "repair") {
        await api.addRepair(asset.id, {
          ...form,
          reported_date: form["reported_date"] || new Date().toISOString().slice(0, 10),
        });
      } else {
        await api.addAudit(asset.id, {
          ...form,
          audit_date: form["audit_date"] || new Date().toISOString().slice(0, 10),
        });
      }
    },
    onSuccess: async () => {
      notify.success(`${TITLES[kind]} saved`);
      setOpen(false);
      setForm({});
      await queryClient.invalidateQueries();
    },
    onError: (error: Error) => notify.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{TITLES[kind]}</DialogTitle>
          <DialogDescription>
            {asset.asset_tag} · {asset.name}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {kind === "assign" ? (
            <>
              <Field label="Link to matching request">
                <select
                  className={selectClass}
                  value={form["request_id"] ?? ""}
                  onChange={selectRequest}
                >
                  <option value="">No request link</option>
                  {openMatchingRequests.map((request) => (
                    <option key={request.id} value={request.id}>
                      {request.request_number} ·{" "}
                      {request.requested_asset ?? request.requestedAsset ?? "Asset requisition"}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Employee">
                <select
                  className={selectClass}
                  value={form["employee_id"] ?? ""}
                  onChange={set("employee_id")}
                  disabled={!!form["request_id"]}
                >
                  <option value="">Select employee</option>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name || p.email}
                    </option>
                  ))}
                </select>
              </Field>
              {form["request_id"] ? (
                <p className="text-xs text-muted-foreground">
                  The employee is filled from the linked request. Remove the request link to choose
                  manually.
                </p>
              ) : null}
              <Field label="Department">
                <select
                  className={selectClass}
                  value={form["department_id"] ?? ""}
                  onChange={set("department_id")}
                >
                  <option value="">Keep current</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Office location / branch">
                <select
                  className={selectClass}
                  value={form["location_id"] ?? ""}
                  onChange={set("location_id")}
                >
                  <option value="">Keep current</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Date assigned">
                <Input
                  type="date"
                  value={form["assigned_date"] ?? ""}
                  onChange={set("assigned_date")}
                />
              </Field>
              <Field label="Expected return date">
                <Input
                  type="date"
                  value={form["expected_return_date"] ?? ""}
                  onChange={set("expected_return_date")}
                />
              </Field>
              <Field label="Notes">
                <Textarea rows={2} value={form["notes"] ?? ""} onChange={set("notes")} />
              </Field>
            </>
          ) : null}

          {kind === "transfer" ? (
            <>
              <Field label="To employee">
                <select
                  className={selectClass}
                  value={form["to_employee_id"] ?? ""}
                  onChange={set("to_employee_id")}
                >
                  <option value="">Unchanged</option>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name || p.email}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="To department">
                <select
                  className={selectClass}
                  value={form["to_department_id"] ?? ""}
                  onChange={set("to_department_id")}
                >
                  <option value="">Unchanged</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="To location / branch">
                <select
                  className={selectClass}
                  value={form["to_location_id"] ?? ""}
                  onChange={set("to_location_id")}
                >
                  <option value="">Unchanged</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Transfer date">
                <Input
                  type="date"
                  value={form["transfer_date"] ?? ""}
                  onChange={set("transfer_date")}
                />
              </Field>
              <Field label="Reason">
                <Textarea rows={2} value={form["reason"] ?? ""} onChange={set("reason")} />
              </Field>
            </>
          ) : null}

          {kind === "maintenance" ? (
            <>
              <Field label="Maintenance type">
                <select
                  className={selectClass}
                  value={form["maintenance_type"] ?? "preventive"}
                  onChange={set("maintenance_type")}
                >
                  {["preventive", "corrective", "service", "inspection", "calibration"].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Vendor">
                <Input value={form["vendor"] ?? ""} onChange={set("vendor")} />
              </Field>
              <Field label="Technician">
                <Input value={form["technician"] ?? ""} onChange={set("technician")} />
              </Field>
              <Field label="Cost">
                <Input
                  type="number"
                  step="0.01"
                  value={form["cost"] ?? ""}
                  onChange={set("cost")}
                />
              </Field>
              <Field label="Service date">
                <Input
                  type="date"
                  value={form["service_date"] ?? ""}
                  onChange={set("service_date")}
                />
              </Field>
              <Field label="Next maintenance">
                <Input
                  type="date"
                  value={form["next_maintenance_date"] ?? ""}
                  onChange={set("next_maintenance_date")}
                />
              </Field>
              <Field label="Notes">
                <Textarea rows={2} value={form["notes"] ?? ""} onChange={set("notes")} />
              </Field>
            </>
          ) : null}

          {kind === "repair" ? (
            <>
              <Field label="Fault description">
                <Textarea
                  rows={3}
                  value={form["fault_description"] ?? ""}
                  onChange={set("fault_description")}
                />
              </Field>
              <Field label="Repair company">
                <Input value={form["repair_company"] ?? ""} onChange={set("repair_company")} />
              </Field>
              <Field label="Repair cost">
                <Input
                  type="number"
                  step="0.01"
                  value={form["repair_cost"] ?? ""}
                  onChange={set("repair_cost")}
                />
              </Field>
              <Field label="Reported date">
                <Input
                  type="date"
                  value={form["reported_date"] ?? ""}
                  onChange={set("reported_date")}
                />
              </Field>
              <Field label="Remarks">
                <Textarea rows={2} value={form["remarks"] ?? ""} onChange={set("remarks")} />
              </Field>
            </>
          ) : null}

          {kind === "audit" ? (
            <>
              <Field label="Audit date">
                <Input type="date" value={form["audit_date"] ?? ""} onChange={set("audit_date")} />
              </Field>
              <Field label="Result">
                <select
                  className={selectClass}
                  value={form["result"] ?? "found"}
                  onChange={set("result")}
                >
                  <option value="found">Found</option>
                  <option value="missing">Missing</option>
                  <option value="damaged">Damaged</option>
                  <option value="wrong_location">Wrong location</option>
                </select>
              </Field>
              <Field label="Actual location">
                <select
                  className={selectClass}
                  value={form["actual_location_id"] ?? ""}
                  onChange={set("actual_location_id")}
                >
                  <option value="">Same as expected</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Remarks">
                <Textarea rows={2} value={form["remarks"] ?? ""} onChange={set("remarks")} />
              </Field>
            </>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            Save record
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export const selectClass =
  "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}
