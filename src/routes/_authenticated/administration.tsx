import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/ui-kit/PageHeader";
import { StatCard } from "@/components/ui-kit/StatCard";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/services/api";
import { ROLE_LABELS, ROLE_ORDER } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { notify } from "@/lib/notifications";

export const Route = createFileRoute("/_authenticated/administration")({
  head: () => ({
    meta: [
      { title: "Administration — GRUMA Asset Register" },
      {
        name: "description",
        content: "Administration workspace in the GRUMA enterprise asset register.",
      },
      { property: "og:title", content: "Administration — GRUMA Asset Register" },
      {
        property: "og:description",
        content: "Administration workspace in the GRUMA enterprise asset register.",
      },
    ],
  }),
  component: Page,
});

type ManagedUser = {
  id: string;
  user_id?: string;
  full_name: string;
  email: string;
  employee_no?: string | null;
  job_title?: string | null;
  phone?: string | null;
  notes?: string | null;
  department_id?: string | null;
  location_name?: string | null;
  is_active: boolean;
};

function Page() {
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: api.users });
  const { data: roles = [] } = useQuery({ queryKey: ["roles"], queryFn: api.roles });
  const { data: departments = [] } = useQuery({
    queryKey: ["departments"],
    queryFn: api.departments,
  });
  const { data: locations = [] } = useQuery({ queryKey: ["locations"], queryFn: api.locations });
  const { data: positions = [] } = useQuery({ queryKey: ["positions"], queryFn: api.positions });
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: api.categories });
  const { data: brands = [] } = useQuery({ queryKey: ["brands"], queryFn: api.brands });
  const { data: suppliers = [] } = useQuery({ queryKey: ["suppliers"], queryFn: api.suppliers });
  const { data: regions = [] } = useQuery({ queryKey: ["regions"], queryFn: api.regions });
  const { data: areas = [] } = useQuery({ queryKey: ["areas"], queryFn: () => api.areas() });

  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<ManagedUser | null>(null);
  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [referenceType, setReferenceType] = useState<ReferenceType | null>(null);
  const queryClient = useQueryClient();

  const roleByUser = useMemo(
    () => new Map(roles.map((role) => [role.user_id, role.role])),
    [roles],
  );
  const filteredUsers = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return users.filter(
      (user) =>
        !needle ||
        [user.full_name, user.email, user.employee_no, user.job_title]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(needle),
    );
  }, [users, search]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!selectedUser) return;
      await api.updateEmployee(selectedUser.id, form);
      if (selectedUser.user_id && form.role)
        await api.setRole(selectedUser.user_id, String(form.role));
    },
    onSuccess: async () => {
      notify.success("User updated");
      setSelectedUser(null);
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      await queryClient.invalidateQueries({ queryKey: ["roles"] });
    },
    onError: (error: Error) => notify.error(error.message),
  });

  const referenceMutation = useMutation({
    mutationFn: async () => {
      if (!referenceType) return;
      const create = {
        category: api.createCategory,
        brand: api.createBrand,
        supplier: api.createSupplier,
        department: api.createDepartment,
        location: api.createLocation,
        region: api.createRegion,
        area: api.createArea,
        position: api.createPosition,
      }[referenceType];
      if (referenceType === "location") {
        return create({
          ...form,
          site_users: [{
            full_name: form.site_user_full_name,
            email: form.site_user_email,
            password: form.site_user_password,
            role: form.site_user_role,
            department_id: form.site_user_department_id,
            position_id: form.site_user_position_id,
          }],
        });
      }
      return create(form);
    },
    onSuccess: async () => {
      notify.success("Dropdown option added");
      setReferenceType(null);
      setForm({});
      await queryClient.invalidateQueries();
    },
    onError: (error: Error) => notify.error(error.message),
  });

  const references: Array<{ type: ReferenceType; label: string; count: number }> = [
    { type: "category", label: "Asset categories", count: categories.length },
    { type: "brand", label: "Brands", count: brands.length },
    { type: "supplier", label: "Suppliers", count: suppliers.length },
    { type: "department", label: "Departments", count: departments.length },
    { type: "location", label: "Office locations", count: locations.length },
    { type: "region", label: "Regions", count: regions.length },
    { type: "area", label: "Areas", count: areas.length },
    { type: "position", label: "Positions", count: positions.length },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Administration"
        description="Manage users, roles, departments and site structure."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Users" value={users.length} icon={ShieldCheck} tone="brand" />
        <StatCard label="Role assignments" value={roles.length} icon={ShieldCheck} tone="cyan" />
        <StatCard
          label="Departments"
          value={departments.length}
          icon={ShieldCheck}
          tone="emerald"
        />
        <StatCard label="Locations" value={locations.length} icon={ShieldCheck} tone="warning" />
      </div>

      <section className="card-elevated p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">Dropdown options</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Add values used by asset, employee and organization forms.
            </p>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {references.map((reference) => (
            <div key={reference.type} className="rounded-lg border border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium">{reference.label}</p>
                  <p className="text-xs text-muted-foreground">{reference.count} available</p>
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={`Add ${reference.label}`}
                  title={`Add ${reference.label}`}
                  onClick={() => {
                    setReferenceType(reference.type);
                    setForm({});
                  }}
                >
                  <Plus />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="card-elevated overflow-hidden">
        <section className="border-b p-5">
          <h2 className="text-sm font-semibold">User management</h2>
          <div className="relative mt-4 max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search name, email, employee number..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </section>
        {filteredUsers.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No users found"
            description="Try a different search term."
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="font-medium">{user.full_name}</div>
                      <div className="text-xs text-muted-foreground">{user.email}</div>
                    </TableCell>
                    <TableCell>
                      {ROLE_LABELS[roleByUser.get(user.user_id) as keyof typeof ROLE_LABELS] ??
                        roleByUser.get(user.user_id) ??
                        "Unassigned"}
                    </TableCell>
                    <TableCell>
                      {departments.find((department) => department.id === user.department_id)
                        ?.name ?? "Unassigned"}
                    </TableCell>
                    <TableCell>{user.location_name ?? "Unassigned"}</TableCell>
                    <TableCell>
                      <span
                        className={user.is_active ? "text-emerald-600" : "text-muted-foreground"}
                      >
                        {user.is_active ? "Active" : "Inactive"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedUser(user);
                          setForm({
                            full_name: user.full_name ?? "",
                            employee_no: user.employee_no ?? "",
                            phone: user.phone ?? "",
                            notes: user.notes ?? "",
                            department_id: user.department_id ?? "",
                            position_id:
                              positions.find((position) => position.name === user.job_title)?.id ??
                              "",
                            is_active: Boolean(user.is_active),
                            role: roleByUser.get(user.user_id) ?? "employee",
                          });
                        }}
                      >
                        Manage
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(selectedUser)}
        onOpenChange={(open) => {
          if (!open) setSelectedUser(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Manage user</DialogTitle>
            <DialogDescription>{selectedUser?.email}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              Full name
              <Input
                className="mt-1"
                value={String(form.full_name ?? "")}
                onChange={(event) => setForm({ ...form, full_name: event.target.value })}
              />
            </label>
            <label className="text-sm">
              Employee number
              <Input
                className="mt-1"
                value={String(form.employee_no ?? "")}
                onChange={(event) => setForm({ ...form, employee_no: event.target.value })}
              />
            </label>
            <label className="text-sm">
              Phone
              <Input
                className="mt-1"
                value={String(form.phone ?? "")}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
              />
            </label>
            <label className="text-sm">
              Role
              <select
                className="mt-1 block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                value={String(form.role ?? "employee")}
                onChange={(event) => setForm({ ...form, role: event.target.value })}
              >
                {ROLE_ORDER.filter((role) => ROLE_LABELS[role]).map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Department
              <select
                className="mt-1 block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                value={String(form.department_id ?? "")}
                onChange={(event) => setForm({ ...form, department_id: event.target.value })}
              >
                <option value="">Unassigned</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Position
              <select
                className="mt-1 block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                value={String(form.position_id ?? "")}
                onChange={(event) => setForm({ ...form, position_id: event.target.value })}
              >
                <option value="">Unassigned</option>
                {positions.map((position) => (
                  <option key={position.id} value={position.id}>
                    {position.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                checked={Boolean(form.is_active)}
                onChange={(event) => setForm({ ...form, is_active: event.target.checked })}
              />{" "}
              Account active
            </label>
            <label className="text-sm sm:col-span-2">
              Notes
              <textarea
                className="mt-1 min-h-24 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                value={String(form.notes ?? "")}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedUser(null)}>
              Cancel
            </Button>
            <Button onClick={() => updateMutation.mutate()} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(referenceType)}
        onOpenChange={(open) => {
          if (!open) setReferenceType(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add {references.find((item) => item.type === referenceType)?.label}</DialogTitle>
            <DialogDescription>This value will be available in the relevant dropdowns immediately.</DialogDescription>
          </DialogHeader>
          <ReferenceFields
            type={referenceType}
            form={form}
            setForm={setForm}
            regions={regions}
            departments={departments}
            positions={positions}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReferenceType(null)}>Cancel</Button>
            <Button onClick={() => referenceMutation.mutate()} disabled={referenceMutation.isPending}>
              {referenceMutation.isPending ? "Adding..." : "Add option"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

type ReferenceType = "category" | "brand" | "supplier" | "department" | "location" | "region" | "area" | "position";

function ReferenceFields({
  type,
  form,
  setForm,
  regions,
  departments,
  positions,
}: {
  type: ReferenceType | null;
  form: Record<string, string | boolean>;
  setForm: (value: Record<string, string | boolean>) => void;
  regions: any[];
  departments: any[];
  positions: any[];
}) {
  if (!type) return null;
  const fields = type === "location"
    ? [["name", "Name"], ["branch", "Branch"]]
    : type === "area"
      ? [["name", "Name"], ["code", "Code"]]
      : [["name", "Name"], ["code", "Code"]];
  return (
    <div className="grid gap-3">
      {type === "area" ? (
        <label className="text-sm">Region
          <select
            className="mt-1 block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            value={String(form.region_id ?? "")}
            onChange={(event) => setForm({ ...form, region_id: event.target.value })}
          >
            <option value="">Select region</option>
            {regions.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)}
          </select>
        </label>
      ) : null}
      {fields.map(([key, label]) => (
        <label key={key} className="text-sm">{label}
          <Input
            className="mt-1"
            value={String(form[key] ?? "")}
            onChange={(event) => setForm({ ...form, [key]: event.target.value })}
            required={key === "name" || key === "code"}
          />
        </label>
      ))}
      {type === "category" ? (
        <label className="text-sm">Default useful life (years)
          <Input className="mt-1" type="number" min="1" value={String(form.default_useful_life ?? "5")} onChange={(event) => setForm({ ...form, default_useful_life: event.target.value })} />
        </label>
      ) : null}
      {type === "location" ? (
        <div className="mt-2 space-y-3 rounded-lg border border-border bg-muted/30 p-3">
          <div>
            <p className="text-sm font-medium">Initial site user account</p>
            <p className="text-xs text-muted-foreground">Create the first login for this location. The password is stored securely.</p>
          </div>
          <label className="text-sm">Full name
            <Input className="mt-1" value={String(form.site_user_full_name ?? "")} onChange={(event) => setForm({ ...form, site_user_full_name: event.target.value })} required />
          </label>
          <label className="text-sm">Email
            <Input className="mt-1" type="email" value={String(form.site_user_email ?? "")} onChange={(event) => setForm({ ...form, site_user_email: event.target.value })} required />
          </label>
          <label className="text-sm">Temporary password
            <Input className="mt-1" type="password" minLength={8} value={String(form.site_user_password ?? "")} onChange={(event) => setForm({ ...form, site_user_password: event.target.value })} required />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Role
              <select className="mt-1 block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm" value={String(form.site_user_role ?? "CLERK")} onChange={(event) => setForm({ ...form, site_user_role: event.target.value })}>
                {ROLE_ORDER.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
              </select>
            </label>
            <label className="text-sm">Department
              <select className="mt-1 block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm" value={String(form.site_user_department_id ?? "")} onChange={(event) => setForm({ ...form, site_user_department_id: event.target.value })}>
                <option value="">Unassigned</option>
                {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
              </select>
            </label>
          </div>
          <label className="text-sm">Position
            <select className="mt-1 block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm" value={String(form.site_user_position_id ?? "")} onChange={(event) => setForm({ ...form, site_user_position_id: event.target.value })}>
              <option value="">Unassigned</option>
              {positions.map((position) => <option key={position.id} value={position.id}>{position.name}</option>)}
            </select>
          </label>
        </div>
      ) : null}
    </div>
  );
}
