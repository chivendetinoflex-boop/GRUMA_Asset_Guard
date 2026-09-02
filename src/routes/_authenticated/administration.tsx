import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Plus, Search, ShieldCheck } from "lucide-react";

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
  const { data: roleCatalog = [] } = useQuery({
    queryKey: ["role-catalog"],
    queryFn: api.listRoles,
  });
  const { data: permissionMatrix = { permissions: [], roles: [] } } = useQuery({
    queryKey: ["role-permissions"],
    queryFn: api.permissions,
  });

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [permissionRoleSearch, setPermissionRoleSearch] = useState("");
  const [permissionGroupFilter, setPermissionGroupFilter] = useState("all");
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [editingRoleCode, setEditingRoleCode] = useState<string | null>(null);
  const [roleForm, setRoleForm] = useState({ code: "", name: "", description: "" });
  const [resetPasswordUser, setResetPasswordUser] = useState<ManagedUser | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [selectedUser, setSelectedUser] = useState<ManagedUser | null>(null);
  const [createUserDialogOpen, setCreateUserDialogOpen] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    full_name: "",
    email: "",
    password: "",
    employee_no: "",
    phone: "",
    notes: "",
    department_id: "",
    position_id: "",
    location_id: "",
    role: "employee" as string,
  });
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

  const visibleUsers = useMemo(
    () =>
      filteredUsers.filter((user) => {
        const userRole = roleByUser.get(user.user_id) ?? "unassigned";
        const matchesRole = roleFilter === "all" || userRole === roleFilter;
        const matchesStatus =
          statusFilter === "all" || (statusFilter === "active" ? user.is_active : !user.is_active);
        return matchesRole && matchesStatus;
      }),
    [filteredUsers, roleByUser, roleFilter, statusFilter],
  );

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

  const resetPasswordMutation = useMutation({
    mutationFn: async () => {
      if (!resetPasswordUser?.user_id) throw new Error("This employee has no login account");
      return api.resetUserPassword(resetPasswordUser.user_id, resetPassword);
    },
    onSuccess: () => {
      notify.success("Password reset. Share the temporary password securely.");
      setResetPasswordUser(null);
      setResetPassword("");
      setShowResetPassword(false);
    },
    onError: (error: Error) => notify.error(error.message),
  });

  const createUserMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        fullName: newUserForm.full_name,
        email: newUserForm.email,
        password: newUserForm.password,
        employeeNo: newUserForm.employee_no,
        role: newUserForm.role,
        departmentId: newUserForm.department_id || undefined,
        positionId: newUserForm.position_id || undefined,
        locationId: newUserForm.location_id || undefined,
        phone: newUserForm.phone || undefined,
        notes: newUserForm.notes || undefined,
      };

      if (!payload.fullName || !payload.email || !payload.password) {
        throw new Error("Full name, email and password are required");
      }

      await api.auth.register(payload.email, payload.password, payload.fullName, payload.employeeNo, {
        role: payload.role,
        departmentId: payload.departmentId,
        positionId: payload.positionId,
        locationId: payload.locationId,
        phone: payload.phone,
        notes: payload.notes,
      });
    },
    onSuccess: async () => {
      notify.success("User account created");
      setCreateUserDialogOpen(false);
      setNewUserForm({
        full_name: "",
        email: "",
        password: "",
        employee_no: "",
        phone: "",
        notes: "",
        department_id: "",
        position_id: "",
        location_id: "",
        role: "employee",
      });
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      await queryClient.invalidateQueries({ queryKey: ["roles"] });
    },
    onError: (error: Error) => notify.error(error.message),
  });

  const permissionsMutation = useMutation({
    mutationFn: async (nextPermissions: Record<string, string[]>) => {
      const updates = Object.entries(nextPermissions).map(([roleCode, permissions]) =>
        api.setRolePermissions(roleCode, permissions),
      );
      await Promise.all(updates);
    },
    onSuccess: async () => {
      notify.success("Role permissions saved");
      await queryClient.invalidateQueries({ queryKey: ["role-permissions"] });
    },
    onError: (error: Error) => notify.error(error.message),
  });

  const createRoleMutation = useMutation({
    mutationFn: async () => {
      if (!roleForm.code || !roleForm.name) {
        throw new Error("Role code and display name are required");
      }
      if (editingRoleCode) {
        return api.updateRole(editingRoleCode, {
          name: roleForm.name,
          description: roleForm.description,
        });
      }
      return api.createRole({
        code: roleForm.code,
        name: roleForm.name,
        description: roleForm.description,
      });
    },
    onSuccess: async () => {
      notify.success(editingRoleCode ? "Role updated" : "Role created");
      setRoleDialogOpen(false);
      setRoleForm({ code: "", name: "", description: "" });
      setEditingRoleCode(null);
      await queryClient.invalidateQueries({ queryKey: ["role-catalog"] });
      await queryClient.invalidateQueries({ queryKey: ["role-permissions"] });
    },
    onError: (error: Error) => notify.error(error.message),
  });

  const permissionRows = useMemo(() => {
    const rows = permissionMatrix.roles.map((role) => ({
      role: role.code,
      name: role.name ?? ROLE_LABELS[role.code as keyof typeof ROLE_LABELS] ?? role.code,
      permissions: new Set(role.permissions ?? []),
    }));
    return rows;
  }, [permissionMatrix]);

  const rolePermissionDraft = useMemo(() => {
    const draft: Record<string, string[]> = {};
    permissionMatrix.roles.forEach((role) => {
      draft[role.code] = role.permissions ?? [];
    });
    return draft;
  }, [permissionMatrix]);

  const [rolePermissionState, setRolePermissionState] = useState<Record<string, string[]>>({});
  useMemo(() => {
    if (Object.keys(rolePermissionState).length === 0 && permissionMatrix.roles.length) {
      setRolePermissionState(rolePermissionDraft);
    }
  }, [permissionMatrix.roles.length, rolePermissionDraft, rolePermissionState]);

  const toggledPermission = (roleCode: string, permissionCode: string) => {
    const current = rolePermissionState[roleCode] ?? [];
    const next = current.includes(permissionCode)
      ? current.filter((item) => item !== permissionCode)
      : [...current, permissionCode];
    setRolePermissionState({ ...rolePermissionState, [roleCode]: next });
  };

  const permissionGroups = useMemo(
    () =>
      permissionMatrix.permissions.reduce<Record<string, typeof permissionMatrix.permissions>>(
        (groups, permission) => {
          const group = permission.group || "General";
          groups[group] = [...(groups[group] ?? []), permission];
          return groups;
        },
        {},
      ),
    [permissionMatrix.permissions],
  );

  const permissionGroupNames = useMemo(() => Object.keys(permissionGroups).sort(), [permissionGroups]);
  const visiblePermissionGroups = useMemo(
    () => Object.entries(permissionGroups).filter(([group]) => permissionGroupFilter === "all" || group === permissionGroupFilter),
    [permissionGroups, permissionGroupFilter],
  );
  const visiblePermissionRoles = useMemo(() => {
    const needle = permissionRoleSearch.trim().toLowerCase();
    return permissionMatrix.roles.filter((role) => !needle || `${role.name} ${role.code}`.toLowerCase().includes(needle));
  }, [permissionMatrix.roles, permissionRoleSearch]);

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
    <div className="space-y-6">
      <PageHeader title="Administration" description="Manage users, roles, departments and site structure." />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Users" value={users.length} icon={ShieldCheck} tone="brand" />
        <StatCard label="Role assignments" value={roles.length} icon={ShieldCheck} tone="cyan" />
        <StatCard label="Departments" value={departments.length} icon={ShieldCheck} tone="emerald" />
        <StatCard label="Locations" value={locations.length} icon={ShieldCheck} tone="warning" />
      </div>

      <section className="card-elevated overflow-hidden">
        <div className="border-b p-5">
          <h2 className="text-sm font-semibold">Dropdown options</h2>
          <p className="mt-1 text-xs text-muted-foreground">Values used by asset, employee and organization forms.</p>
        </div>
        <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
          {references.map((reference) => (
            <div key={reference.type} className="flex items-center justify-between rounded-lg border border-border bg-muted/20 p-3">
              <div>
                <p className="text-sm font-medium">{reference.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">{reference.count} available</p>
              </div>
              <Button variant="outline" size="icon" aria-label={`Add ${reference.label}`} title={`Add ${reference.label}`} onClick={() => { setReferenceType(reference.type); setForm({}); }}>
                <Plus />
              </Button>
            </div>
          ))}
        </div>
      </section>

      <section className="card-elevated overflow-hidden">
        <div className="border-b p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 className="text-sm font-semibold">User management</h2>
              <p className="mt-1 text-xs text-muted-foreground">Review accounts, roles and organizational placement.</p>
            </div>
            <Button onClick={() => setCreateUserDialogOpen(true)}><Plus /> Add user account</Button>
          </div>
          <div className="relative mt-4 max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="bg-muted/20 pl-9" placeholder="Search name, email, employee number..." value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <select
              aria-label="Filter users by role"
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="all">All roles</option>
              {ROLE_ORDER.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
            </select>
            <select
              aria-label="Filter users by status"
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
        {visibleUsers.length === 0 ? <EmptyState icon={ShieldCheck} title="No users found" description="Try a different search or filter." /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>User</TableHead><TableHead>Role</TableHead><TableHead>Department</TableHead><TableHead>Location</TableHead><TableHead>Status</TableHead><TableHead>Roles</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
              <TableBody>{visibleUsers.map((user) => {
                const assignedRole = roleByUser.get(user.user_id);
                return <TableRow key={user.id}>
                  <TableCell><div className="font-medium">{user.full_name}</div><div className="text-xs text-muted-foreground">{user.email}</div></TableCell>
                  <TableCell>{ROLE_LABELS[assignedRole as keyof typeof ROLE_LABELS] ?? assignedRole ?? "Unassigned"}</TableCell>
                  <TableCell>{departments.find((department) => department.id === user.department_id)?.name ?? <span className="text-muted-foreground">Unassigned</span>}</TableCell>
                  <TableCell>{user.location_name ?? <span className="text-muted-foreground">Unassigned</span>}</TableCell>
                  <TableCell><span className={user.is_active ? "text-emerald-600" : "text-muted-foreground"}>{user.is_active ? "Active" : "Inactive"}</span></TableCell>
                  <TableCell><span className="rounded-full bg-muted px-2 py-1 text-xs">{assignedRole ? "1 role" : "0 roles"}</span></TableCell>
                  <TableCell className="text-right"><div className="flex justify-end gap-2"><Button variant="outline" size="sm" onClick={() => { setSelectedUser(user); setForm({ full_name: user.full_name ?? "", employee_no: user.employee_no ?? "", phone: user.phone ?? "", notes: user.notes ?? "", department_id: user.department_id ?? "", position_id: positions.find((position) => position.name === user.job_title)?.id ?? "", is_active: Boolean(user.is_active), role: assignedRole ?? "employee" }); }}>Manage</Button><Button variant="outline" size="sm" disabled={!user.user_id} onClick={() => { setResetPasswordUser(user); setResetPassword(""); }}>Reset password</Button></div></TableCell>
                </TableRow>;
              })}</TableBody>
            </Table>
          </div>
        )}
      </section>

      <section className="card-elevated overflow-hidden">
        <div className="flex flex-col gap-4 border-b p-5 sm:flex-row sm:items-start sm:justify-between">
          <div><h2 className="text-sm font-semibold">Roles</h2><p className="mt-1 text-xs text-muted-foreground">Create and update role metadata and permission coverage.</p></div>
          <Button onClick={() => { setEditingRoleCode(null); setRoleForm({ code: "", name: "", description: "" }); setRoleDialogOpen(true); }}><Plus /> Create role</Button>
        </div>
        <div className="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-3">
          {roleCatalog.map((role) => <div key={role.code} className="rounded-lg border border-border p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-medium">{role.name}</p><p className="text-xs text-muted-foreground">{role.code}</p></div><Button variant="outline" size="sm" onClick={() => { setEditingRoleCode(role.code); setRoleForm({ code: role.code, name: role.name, description: role.description ?? "" }); setRoleDialogOpen(true); }}>Edit</Button></div><p className="mt-3 text-xs text-muted-foreground">{role.description || "No description"}</p><p className="mt-3 text-[11px] text-muted-foreground">{role.permissions.length} permissions</p></div>)}
        </div>
      </section>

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
        open={createUserDialogOpen}
        onOpenChange={(open) => {
          if (!open) setCreateUserDialogOpen(false);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Create user account</DialogTitle>
            <DialogDescription>Create login credentials for a new employee and assign them a role immediately.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm sm:col-span-2">
              Full name
              <Input
                className="mt-1"
                value={newUserForm.full_name}
                onChange={(event) => setNewUserForm({ ...newUserForm, full_name: event.target.value })}
              />
            </label>
            <label className="text-sm">
              Email
              <Input
                type="email"
                className="mt-1"
                value={newUserForm.email}
                onChange={(event) => setNewUserForm({ ...newUserForm, email: event.target.value })}
              />
            </label>
            <label className="text-sm">
              Temporary password
              <Input
                type="password"
                className="mt-1"
                value={newUserForm.password}
                onChange={(event) => setNewUserForm({ ...newUserForm, password: event.target.value })}
              />
            </label>
            <label className="text-sm">
              Employee number
              <Input
                className="mt-1"
                value={newUserForm.employee_no}
                onChange={(event) => setNewUserForm({ ...newUserForm, employee_no: event.target.value })}
              />
            </label>
            <label className="text-sm">
              Role
              <select
                className="mt-1 block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                value={newUserForm.role}
                onChange={(event) => setNewUserForm({ ...newUserForm, role: event.target.value })}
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
                value={newUserForm.department_id}
                onChange={(event) => setNewUserForm({ ...newUserForm, department_id: event.target.value })}
              >
                <option value="">Unassigned</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>{department.name}</option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Position
              <select
                className="mt-1 block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                value={newUserForm.position_id}
                onChange={(event) => setNewUserForm({ ...newUserForm, position_id: event.target.value })}
              >
                <option value="">Unassigned</option>
                {positions.map((position) => (
                  <option key={position.id} value={position.id}>{position.name}</option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Location
              <select
                className="mt-1 block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                value={newUserForm.location_id}
                onChange={(event) => setNewUserForm({ ...newUserForm, location_id: event.target.value })}
              >
                <option value="">Unassigned</option>
                {locations.map((location) => (
                  <option key={location.id} value={location.id}>{location.name}</option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Phone
              <Input
                className="mt-1"
                value={newUserForm.phone}
                onChange={(event) => setNewUserForm({ ...newUserForm, phone: event.target.value })}
              />
            </label>
            <label className="text-sm sm:col-span-2">
              Notes
              <textarea
                className="mt-1 min-h-24 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                value={newUserForm.notes}
                onChange={(event) => setNewUserForm({ ...newUserForm, notes: event.target.value })}
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateUserDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => createUserMutation.mutate()} disabled={createUserMutation.isPending}>
              {createUserMutation.isPending ? "Creating..." : "Create account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(resetPasswordUser)}
        onOpenChange={(open) => {
          if (!open) {
            setResetPasswordUser(null);
            setResetPassword("");
            setShowResetPassword(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset user password</DialogTitle>
            <DialogDescription>
              Set a new temporary password for {resetPasswordUser?.email}. The current password cannot be viewed.
            </DialogDescription>
          </DialogHeader>
          <label className="text-sm">
            New temporary password
            <div className="relative mt-1">
              <Input
                className="pr-10"
                type={showResetPassword ? "text" : "password"}
                minLength={8}
                value={resetPassword}
                onChange={(event) => setResetPassword(event.target.value)}
              />
              <button
                type="button"
                className="absolute right-0 top-0 flex h-9 w-9 items-center justify-center text-muted-foreground hover:text-foreground"
                aria-label={showResetPassword ? "Hide new password" : "Show new password"}
                title={showResetPassword ? "Hide new password" : "Show new password"}
                onClick={() => setShowResetPassword((visible) => !visible)}
              >
                {showResetPassword ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetPasswordUser(null)}>Cancel</Button>
            <Button
              onClick={() => resetPasswordMutation.mutate()}
              disabled={resetPassword.length < 8 || resetPasswordMutation.isPending}
            >
              {resetPasswordMutation.isPending ? "Resetting..." : "Reset password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <section className="card-elevated p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">Role permissions</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Manage the permission matrix for each role and persist it to the backend.
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => permissionsMutation.mutate(rolePermissionState)}
            disabled={permissionsMutation.isPending}
          >
            {permissionsMutation.isPending ? "Saving..." : "Save permissions"}
          </Button>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-b pb-4 sm:flex-row">
          <Input
            aria-label="Search permission roles"
            className="sm:max-w-sm"
            placeholder="Search roles..."
            value={permissionRoleSearch}
            onChange={(event) => setPermissionRoleSearch(event.target.value)}
          />
          <select
            aria-label="Filter permissions by group"
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            value={permissionGroupFilter}
            onChange={(event) => setPermissionGroupFilter(event.target.value)}
          >
            <option value="all">All permission groups</option>
            {permissionGroupNames.map((group) => <option key={group} value={group}>{group}</option>)}
          </select>
        </div>

        <div className="mt-4 overflow-x-auto">
          <div className="min-w-[720px] space-y-4">
            {visiblePermissionRoles.length === 0 ? (
              <p className="text-sm text-muted-foreground">No role permissions loaded yet.</p>
            ) : (
              visiblePermissionRoles.map((role) => (
                <div key={role.code} className="rounded-lg border border-border p-3">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="font-medium">{ROLE_LABELS[role.code as keyof typeof ROLE_LABELS] ?? role.name ?? role.code}</p>
                    <span className="text-xs text-muted-foreground">{role.permissions.length} permissions</span>
                  </div>
                  <div className="space-y-4">
                    {visiblePermissionGroups.map(([group, permissions]) => (
                      <div key={`${role.code}-${group}`} className="rounded-md border border-border p-3">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {group}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {permissions.map((permission) => (
                            <label
                              key={`${role.code}-${permission.code}`}
                              className="flex items-center gap-2 rounded-md border border-border px-2 py-1 text-xs"
                            >
                              <input
                                type="checkbox"
                                checked={(rolePermissionState[role.code] ?? role.permissions).includes(permission.code)}
                                onChange={() => toggledPermission(role.code, permission.code)}
                              />
                              {permission.label || permission.code}
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <Dialog
        open={roleDialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            setRoleDialogOpen(false);
            setEditingRoleCode(null);
            setRoleForm({ code: "", name: "", description: "" });
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingRoleCode ? "Edit role" : "Create role"}</DialogTitle>
            <DialogDescription>
              {editingRoleCode
                ? "Update the selected role metadata."
                : "Define a new application role and assign it to users later."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <label className="text-sm">
              Role code
              <Input
                className="mt-1"
                value={roleForm.code}
                disabled={Boolean(editingRoleCode)}
                onChange={(event) => setRoleForm({ ...roleForm, code: event.target.value })}
              />
            </label>
            <label className="text-sm">
              Display name
              <Input
                className="mt-1"
                value={roleForm.name}
                onChange={(event) => setRoleForm({ ...roleForm, name: event.target.value })}
              />
            </label>
            <label className="text-sm">
              Description
              <textarea
                className="mt-1 min-h-24 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                value={roleForm.description}
                onChange={(event) => setRoleForm({ ...roleForm, description: event.target.value })}
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRoleDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => createRoleMutation.mutate()} disabled={createRoleMutation.isPending}>
              {createRoleMutation.isPending
                ? editingRoleCode
                  ? "Saving..."
                  : "Creating..."
                : editingRoleCode
                  ? "Save role"
                  : "Create role"}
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
