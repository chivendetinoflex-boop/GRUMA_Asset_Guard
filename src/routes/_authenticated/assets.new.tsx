import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notifications";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, selectClass } from "@/components/assets/AssetActions";
import { api } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { CONDITION_LABELS, DEPRECIATION_LABELS, STATUS_LABELS } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/assets/new")({
  head: () => ({
    meta: [
      { title: "Register asset — GRUMA" },
      { name: "description", content: "Capture a new asset into the GRUMA register with full procurement detail." },
      { property: "og:title", content: "Register asset — GRUMA" },
      { property: "og:description", content: "Add an asset with category, cost, warranty, custody and depreciation detail." },
    ],
  }),
  component: NewAssetPage,
});

function NewAssetPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { canManage } = useAuth();
  const [form, setForm] = useState<Record<string, string>>({ condition: "good", status: "available", depreciation_method: "straight_line" });
  const [photo, setPhoto] = useState<File | null>(null);

  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: api.categories });
  const { data: departments = [] } = useQuery({ queryKey: ["departments"], queryFn: api.departments });
  const { data: locations = [] } = useQuery({ queryKey: ["locations"], queryFn: api.locations });
  const { data: suppliers = [] } = useQuery({ queryKey: ["suppliers"], queryFn: api.suppliers });
  const { data: brands = [] } = useQuery({ queryKey: ["brands"], queryFn: api.brands });
  const { data: people = [] } = useQuery({ queryKey: ["people"], queryFn: api.people });
  const { data: requests = [] } = useQuery({ queryKey: ["requests"], queryFn: () => api.requests() });
  const activePeople = people.filter((person) => person.is_active);
  const openRequisitions = requests.filter((request) => request.request_type === "ASSET_REQUISITION" && !["COMPLETED", "REJECTED", "ADMIN_REJECTED"].includes(request.status));

  const set = (key: string) => (event: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const selectRequest = (event: { target: { value: string } }) => {
    const requestId = event.target.value;
    const request = openRequisitions.find((item) => item.id === requestId);
    setForm((prev) => ({
      ...prev,
      request_id: requestId,
      ...(request?.requested_asset || request?.requestedAsset ? { name: request.requested_asset ?? request.requestedAsset } : {}),
      ...(request?.department_id || request?.departmentId ? { department_id: request.department_id ?? request.departmentId } : {}),
      ...(request?.location_id || request?.locationId ? { location_id: request.location_id ?? request.locationId } : {}),
    }));
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (!form["name"]?.trim()) throw new Error("Asset name is required");
      let photoUrl: string | null = null;
      if (photo) {
        photoUrl = (await api.upload(photo)).path;
      }
      return api.createAsset({ ...form, photo_url: photoUrl });
    },
    onSuccess: async (data) => {
      notify.success(`${data.asset_tag} registered`);
      await queryClient.invalidateQueries();
      navigate({ to: "/assets/$assetId", params: { assetId: data.id } });
    },
    onError: (error: Error) => notify.error(error.message),
  });

  if (!canManage) {
    return (
      <div className="card-elevated p-8 text-center text-sm text-muted-foreground">
        Your role does not permit asset registration. Contact a System or ICT Administrator.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Register asset" description="The asset tag and QR code are generated automatically." />

      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate();
        }}
      >
        <section className="card-elevated space-y-4 p-5">
          <h2 className="text-sm font-semibold">Identification</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Fulfill requisition">
              <select className={selectClass} value={form["request_id"] ?? ""} onChange={selectRequest}>
                <option value="">No requisition link</option>
                {openRequisitions.map((request) => <option key={request.id} value={request.id}>{request.request_number} · {request.requested_asset ?? request.requestedAsset ?? "Asset requisition"}</option>)}
              </select>
            </Field>
            <Field label="Asset name *">
              <Input value={form["name"] ?? ""} onChange={set("name")} maxLength={160} required />
            </Field>
            <Field label="Category">
              <select className={selectClass} value={form["category_id"] ?? ""} onChange={set("category_id")}>
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Serial number">
              <Input value={form["serial_number"] ?? ""} onChange={set("serial_number")} maxLength={80} />
            </Field>
            <Field label="Brand">
              <select className={selectClass} value={form["brand_id"] ?? ""} onChange={set("brand_id")}>
                <option value="">Select brand</option>
                {brands.filter((brand) => brand.is_active).map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Model">
              <Input value={form["model"] ?? ""} onChange={set("model")} maxLength={80} />
            </Field>
            <Field label="Manufacturer">
              <Input value={form["manufacturer"] ?? ""} onChange={set("manufacturer")} maxLength={80} />
            </Field>
          </div>
        </section>

        <section className="card-elevated space-y-4 p-5">
          <h2 className="text-sm font-semibold">Procurement & finance</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Purchase date">
              <Input type="date" value={form["purchase_date"] ?? ""} onChange={set("purchase_date")} />
            </Field>
            <Field label="Purchase cost (USD)">
              <Input type="number" step="0.01" min="0" value={form["purchase_cost"] ?? ""} onChange={set("purchase_cost")} />
            </Field>
            <Field label="Supplier">
              <select className={selectClass} value={form["supplier_id"] ?? ""} onChange={set("supplier_id")}>
                <option value="">Select supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Warranty expiry">
              <Input type="date" value={form["warranty_expiry"] ?? ""} onChange={set("warranty_expiry")} />
            </Field>
            <Field label="Useful life (years)">
              <Input type="number" min="1" max="50" value={form["useful_life_years"] ?? ""} onChange={set("useful_life_years")} />
            </Field>
            <Field label="Depreciation method">
              <select className={selectClass} value={form["depreciation_method"] ?? ""} onChange={set("depreciation_method")}>
                {Object.entries(DEPRECIATION_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </section>

        <section className="card-elevated space-y-4 p-5">
          <h2 className="text-sm font-semibold">Custody & condition</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Department">
              <select className={selectClass} value={form["department_id"] ?? ""} onChange={set("department_id")}>
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Office location">
              <select className={selectClass} value={form["location_id"] ?? ""} onChange={set("location_id")}>
                <option value="">Select location</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Assign to">
              <select className={selectClass} value={form["custodian_id"] ?? ""} onChange={set("custodian_id")}>
                <option value="">Leave unassigned</option>
                {activePeople.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.full_name || person.email}{person.job_title && person.job_title !== "N/A" ? ` — ${person.job_title}` : ""}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Condition">
              <select className={selectClass} value={form["condition"] ?? ""} onChange={set("condition")}>
                {Object.entries(CONDITION_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select className={selectClass} value={form["status"] ?? ""} onChange={set("status")}>
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Next maintenance">
              <Input type="date" value={form["next_maintenance_date"] ?? ""} onChange={set("next_maintenance_date")} />
            </Field>
          </div>
          <p className="text-xs text-muted-foreground">
            Selecting an employee assigns the asset immediately and records the assignment in its history. Leave it unassigned to assign it later.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Photo">
              <Input type="file" accept="image/*" onChange={(event) => setPhoto(event.target.files?.[0] ?? null)} />
            </Field>
            <Field label="Notes">
              <Textarea rows={3} value={form["notes"] ?? ""} onChange={set("notes")} maxLength={1000} />
            </Field>
          </div>
        </section>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => navigate({ to: "/assets" })}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            Register asset
          </Button>
        </div>
      </form>
    </div>
  );
}
