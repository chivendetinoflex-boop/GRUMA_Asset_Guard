# MySQL 8 Database Design

## Existing model reused

The schema reuses `users`, `employees`, `roles`, `permissions`, `user_roles`,
`role_permissions`, `regions`, `areas`, `departments`, `positions`, `locations`,
`assets`, `asset_assignments`, `asset_movements`, vendor/procurement tables,
maintenance/repair tables, and `audit_logs`. No duplicate role, employee, or
assignment table is introduced.

`User` is the login/account identity. `Employee` is its optional, one-to-one
employment profile and is the canonical organizational identity: it contains
position, home region, area, department, and the self-referencing
`supervisor_id`. This preserves support for staff records that do not yet have
system access while every application user can have a profile and hold assets.

## Organization and locations

`regions -> areas` is mandatory. Departments may be company-wide or linked to
a region and/or area. A location belongs to an area; its region is therefore
derived through `locations.area_id -> areas.region_id`. Assets reference their
physical `location_id` and may reference their owning `department_id`; no
redundant asset region is stored.

Users assigned to multiple managed regions use `user_regions`; this is separate
from the employee's home region. It supports regional-manager scopes without
comma-separated values. Regions, areas, departments, positions, roles, asset
categories, locations, and vendors are all reference tables suitable for
dropdowns.

## Hierarchy, roles, and assets

`employees.supervisor_id -> employees.id` supports arbitrary depth reporting
trees. A check constraint rejects self-supervision. Detecting cycles longer
than one row requires a recursive hierarchy check in the service transaction
before changing a supervisor; MySQL row constraints cannot safely express that
cross-row recursive rule.

The role tables remain the single RBAC system. The role enum now includes
`SUPER_USER`, `SYSTEM_ADMINISTRATOR`, `REGIONAL_MANAGER`, `SUPERVISOR`, and
`CLERK`, while retaining the legacy application roles. A nullable generated
column plus unique index permits at most one account where both `is_active` and
`is_super_user` are true. The seed establishes that account. The complementary
"at least one" rule cannot be expressed as a safe row-level MySQL constraint;
the account-provisioning transaction must refuse to deactivate or remove the
last active super user.

`asset_assignments` is the authoritative custody history. An open assignment
has `returned_date IS NULL`; it records assignee, assigning user, optional
approver, and returning user. MySQL triggers derive the legacy `is_active` and
`active_asset_id` compatibility fields from `returned_date`; the unique
`active_asset_id` prevents two open assignments for an asset. The legacy
`assets.custodian_id` is a synchronized projection for existing consumers, not
an independent source of truth. Consequently, every employee profile—regardless
of role—uses the same assignment relation.

Historical asset children use restrictive asset foreign keys so physical asset
deletion cannot silently erase assignments, movements, maintenance, repairs,
audits, or documents. Use the existing soft-delete fields instead.

## Indexes and audit

The design indexes employee organization filters, area/region lookups,
department geography, `user_regions`, asset status/location/department paths,
and open/history assignment queries by `(asset_id, returned_date)` and
`(employee_id, returned_date)`. Audit logs retain actor, entity, timestamp, and
MySQL JSON old/new snapshots; password hashes must never be copied into them.

## Migration and deployment

`migrations/20260818120000_mysql_normalized_asset_model` is a baseline MySQL
8.x migration generated from the Prisma model and includes the MySQL-only
checks, triggers, and generated column described above. It is intended for a
new MySQL database because this repository previously had no migration history.
For a populated database, take a backup and create a separately reviewed
expand/backfill/contract migration; do not apply this baseline over existing
tables.
