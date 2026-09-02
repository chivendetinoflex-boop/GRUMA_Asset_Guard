import { http } from '@/services/http';

export type AssetRow = any;
export type AssignmentRow = any;
export type TransferRow = any;
export type MaintenanceRow = any;
export type RepairRow = any;
export type AuditRow = any;
export type ApiIdentity = { user: { id: string; email: string }; profile: any | null; roles: string[] };

const query = (params: Record<string, string | undefined>) => {
  const values = new URLSearchParams(Object.entries(params).filter(([, value]) => value != null) as Array<[string, string]>);
  return values.size ? `?${values}` : '';
};

export const api = {
  auth: {
    me: () => http.get<ApiIdentity>('/auth/me'),
    login: (email: string, password: string) => http.post<ApiIdentity>('/auth/login', { email, password }),
    register: (
      email: string,
      password: string,
      fullName: string,
      employeeNo?: string,
      extra: Record<string, unknown> = {},
    ) => http.post<ApiIdentity>('/auth/register', { email, password, fullName, employeeNo, ...extra }),
    logout: () => http.post<void>('/auth/logout'),
  },
  assets: () => http.get<AssetRow[]>('/assets'),
  asset: (id: string) => http.get<AssetRow>(`/assets/${id}`),
  createAsset: (payload: Record<string, unknown>) => http.post<{ id: string; asset_tag: string; name: string }>('/assets', payload),
  updateAsset: (id: string, payload: Record<string, unknown>) => http.patch<AssetRow>(`/assets/${id}`, payload),
  categories: () => http.get<any[]>('/reference/asset-categories'),
  createCategory: (payload: Record<string, unknown>) => http.post<any>('/reference/asset-categories', payload),
  updateCategory: (id: string, payload: Record<string, unknown>) => http.patch<any>(`/reference/asset-categories/${id}`, payload),
  departments: () => http.get<any[]>('/reference/departments'),
  createDepartment: (payload: Record<string, unknown>) => http.post<any>('/reference/departments', payload),
  updateDepartment: (id: string, payload: Record<string, unknown>) => http.patch<any>(`/reference/departments/${id}`, payload),
  locations: () => http.get<any[]>('/reference/locations'),
  createLocation: (payload: Record<string, unknown>) => http.post<any>('/reference/locations', payload),
  updateLocation: (id: string, payload: Record<string, unknown>) => http.patch<any>(`/reference/locations/${id}`, payload),
  suppliers: () => http.get<any[]>('/reference/vendors'),
  createSupplier: (payload: Record<string, unknown>) => http.post<any>('/reference/vendors', payload),
  updateSupplier: (id: string, payload: Record<string, unknown>) => http.patch<any>(`/reference/vendors/${id}`, payload),
  brands: () => http.get<any[]>('/reference/brands'),
  createBrand: (payload: Record<string, unknown>) => http.post<any>('/reference/brands', payload),
  updateBrand: (id: string, payload: Record<string, unknown>) => http.patch<any>(`/reference/brands/${id}`, payload),
  regions: () => http.get<any[]>('/reference/regions'),
  createRegion: (payload: Record<string, unknown>) => http.post<any>('/reference/regions', payload),
  updateRegion: (id: string, payload: Record<string, unknown>) => http.patch<any>(`/reference/regions/${id}`, payload),
  areas: (regionId?: string) => http.get<any[]>(`/reference/areas${query({ regionId })}`),
  createArea: (payload: Record<string, unknown>) => http.post<any>('/reference/areas', payload),
  updateArea: (id: string, payload: Record<string, unknown>) => http.patch<any>(`/reference/areas/${id}`, payload),
  positions: () => http.get<any[]>('/reference/positions'),
  createPosition: (payload: Record<string, unknown>) => http.post<any>('/reference/positions', payload),
  updatePosition: (id: string, payload: Record<string, unknown>) => http.patch<any>(`/reference/positions/${id}`, payload),
  people: () => http.get<any[]>('/employees'),
  users: () => http.get<any[]>('/users'),
  updateEmployee: (id: string, payload: Record<string, unknown>) => http.patch<any>(`/employees/${id}`, payload),
  resetUserPassword: (id: string, password: string) => http.patch<{ id: string; email: string; password_reset: boolean }>(`/users/${id}/password`, { password }),
  roles: () => http.get<any[]>('/roles/assignments'),
  listRoles: () => http.get<any[]>('/roles'),
  createRole: (payload: Record<string, unknown>) => http.post<any>('/roles', payload),
  updateRole: (code: string, payload: Record<string, unknown>) => http.patch<any>(`/roles/${code}`, payload),
  permissions: () => http.get<{ permissions: any[]; roles: any[] }>('/roles/permissions'),
  setRolePermissions: (roleCode: string, permissions: string[]) => http.patch<{ permissions: any[]; roles: any[] }>(`/roles/${roleCode}/permissions`, { permissions }),
  setRole: (userId: string, role: string) => http.patch<void>(`/users/${userId}/role`, { role }),
  assignments: (assetId?: string) => http.get<AssignmentRow[]>(`/assignments${query({ assetId })}`),
  acceptAssignment: (assignmentId: string) => http.post(`/assignments/${assignmentId}/accept`),
  rejectAssignment: (assignmentId: string) => http.post(`/assignments/${assignmentId}/reject`),
  assign: (assetId: string, payload: Record<string, unknown>) => http.post(`/assets/${assetId}/assignments`, payload),
  returnAsset: (assetId: string) => http.post<void>(`/assets/${assetId}/return`),
  transfers: (assetId?: string) => http.get<TransferRow[]>(`/transfers${query({ assetId })}`),
  transfer: (assetId: string, payload: Record<string, unknown>) => http.post(`/assets/${assetId}/transfers`, payload),
  maintenance: (assetId?: string) => http.get<MaintenanceRow[]>(`/maintenance-records${query({ assetId })}`),
  addMaintenance: (assetId: string, payload: Record<string, unknown>) => http.post(`/assets/${assetId}/maintenance-records`, payload),
  repairs: (assetId?: string) => http.get<RepairRow[]>(`/repairs${query({ assetId })}`),
  addRepair: (assetId: string, payload: Record<string, unknown>) => http.post(`/assets/${assetId}/repairs`, payload),
  audits: (assetId?: string) => http.get<AuditRow[]>(`/asset-audits${query({ assetId })}`),
  addAudit: (assetId: string, payload: Record<string, unknown>) => http.post(`/assets/${assetId}/audits`, payload),
  documents: (assetId: string) => http.get<any[]>(`/assets/${assetId}/documents`),
  activity: (limit = 200) => http.get<any[]>(`/audit-logs${query({ limit: String(limit) })}`),
  notifications: () => http.get<any[]>('/notifications'),
  markNotificationsRead: () => http.patch<void>('/notifications/read-all'),
  settings: () => http.get<any[]>('/settings'),
  updateMyProfile: (payload: Record<string, unknown>) => http.patch('/me', payload),
  upload: (file: File) => http.upload<{ path: string; file_name: string; file_size: number; mime_type: string }>(file),
};

// Lifecycle endpoints now write immutable audit entries on the server. Kept only while callers migrate.
export async function logActivity(_entry: Record<string, unknown>) {}
export async function notify(_userId: string, _title: string, _body: string, _kind = 'info', _assetId?: string) {}
