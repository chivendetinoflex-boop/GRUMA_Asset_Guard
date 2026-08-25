import type { Enums } from "@/integrations/supabase/types";

export const ORG = {
  legalName: "GLOBAL Risk Underwriting Managers (Private) Limited",
  shortName: "GRUMA",
  tagline: "Enterprise Asset Register",
};

export type AppRole =
  | "SUPER_USER"
  | "SYSTEM_ADMINISTRATOR"
  | "REGIONAL_MANAGER"
  | "SUPERVISOR"
  | "CLERK"
  | "system_admin"
  | "ict_admin"
  | "finance_officer"
  | "dept_manager"
  | "employee"
  | "auditor";
export type AssetStatus = Enums<"asset_status">;
export type AssetCondition = Enums<"asset_condition">;

export const ROLE_LABELS: Record<AppRole, string> = {
  SUPER_USER: "Super User",
  SYSTEM_ADMINISTRATOR: "System Administrator",
  REGIONAL_MANAGER: "Regional Manager",
  SUPERVISOR: "Supervisor",
  CLERK: "Clerk",
  system_admin: "System Administrator",
  ict_admin: "ICT Administrator",
  finance_officer: "Finance Officer",
  dept_manager: "Department Manager",
  employee: "Employee",
  auditor: "Auditor",
};

export const ROLE_ORDER: AppRole[] = [
  "SUPER_USER",
  "SYSTEM_ADMINISTRATOR",
  "REGIONAL_MANAGER",
  "SUPERVISOR",
  "CLERK",
  "system_admin",
  "ict_admin",
  "finance_officer",
  "dept_manager",
  "employee",
  "auditor",
];

export const STATUS_LABELS: Record<AssetStatus, string> = {
  available: "Available",
  assigned: "Assigned",
  in_maintenance: "In Maintenance",
  under_repair: "Under Repair",
  lost: "Lost",
  disposed: "Disposed",
  written_off: "Written Off",
  retired: "Retired",
};

export const STATUS_TONE: Record<AssetStatus, "success" | "info" | "warning" | "danger" | "neutral"> = {
  available: "success",
  assigned: "info",
  in_maintenance: "warning",
  under_repair: "warning",
  lost: "danger",
  disposed: "neutral",
  written_off: "danger",
  retired: "neutral",
};

export const CONDITION_LABELS: Record<AssetCondition, string> = {
  new: "New",
  excellent: "Excellent",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
  damaged: "Damaged",
};

export const DEPRECIATION_LABELS: Record<Enums<"depreciation_method">, string> = {
  straight_line: "Straight Line",
  reducing_balance: "Reducing Balance",
  none: "Not Depreciated",
};

export const MAINTENANCE_STATUS_LABELS: Record<Enums<"maintenance_status">, string> = {
  scheduled: "Scheduled",
  in_progress: "In Progress",
  completed: "Completed",
  overdue: "Overdue",
  cancelled: "Cancelled",
};

export const REPAIR_STATUS_LABELS: Record<Enums<"repair_status">, string> = {
  reported: "Reported",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const AUDIT_RESULT_LABELS: Record<Enums<"audit_result">, string> = {
  found: "Found",
  missing: "Missing",
  damaged: "Damaged",
  wrong_location: "Wrong Location",
};

export const DOCUMENT_TYPES = [
  "Purchase Invoice",
  "Warranty Certificate",
  "User Manual",
  "Service Contract",
  "Maintenance Report",
  "Insurance Schedule",
  "Photograph",
  "Disposal Certificate",
  "Other",
] as const;

export const MAINTENANCE_TYPES = ["preventive", "corrective", "service", "inspection", "calibration"] as const;
