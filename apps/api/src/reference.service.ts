import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { AppRole, Prisma, RequestStatus } from "@prisma/client";
import * as argon2 from "argon2";
import { AuditService } from "./audit.service";
import { RequestUser } from "./common/current-user.decorator";
import { PrismaService } from "./prisma/prisma.service";
import { DEFAULT_PERMISSION_DEFS } from "./rbac/default-permissions";

const iso = (value: Date) => value.toISOString();

@Injectable()
export class ReferenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  departments() {
    return this.prisma.department
      .findMany({ where: { deletedAt: null }, orderBy: { name: "asc" } })
      .then((rows) =>
        rows.map((r) => ({
          id: r.id,
          name: r.name,
          code: r.code,
          description: r.description,
          manager_id: r.managerId,
          created_at: iso(r.createdAt),
        })),
      );
  }
  async createDepartment(input: Record<string, unknown>, actor: RequestUser) {
    const name = String(input.name ?? "").trim();
    const code = String(input.code ?? "").trim();
    if (!name || !code) throw new BadRequestException("Department name and code are required");
    return this.prisma.$transaction(async (tx) => {
      const department = await tx.department.create({
        data: {
          name,
          code,
          description: input.description ? String(input.description).trim() : null,
          regionId: input.region_id ? String(input.region_id) : null,
          areaId: input.area_id ? String(input.area_id) : null,
        },
      });
      await this.audit.record(tx, actor, {
        action: "department_created",
        entity: "department",
        entityId: department.id,
        newValue: { name: department.name, code: department.code },
      });
      return department;
    });
  }
  locations() {
    return this.prisma.location
      .findMany({ where: { deletedAt: null }, orderBy: { name: "asc" } })
      .then((rows) =>
        rows.map((r) => ({
          id: r.id,
          name: r.name,
          branch: r.branch,
          address: r.address,
          city: r.city,
          country: r.country,
          created_at: iso(r.createdAt),
        })),
      );
  }
  async createLocation(input: Record<string, unknown>, actor: RequestUser) {
    const name = String(input.name ?? "").trim();
    if (!name) throw new BadRequestException("Location name is required");
    const siteUsers = Array.isArray(input.site_users) ? input.site_users : [];
    return this.prisma.$transaction(async (tx) => {
      const location = await tx.location.create({
        data: {
          name,
          branch: input.branch ? String(input.branch).trim() : null,
          address: input.address ? String(input.address).trim() : null,
          city: input.city ? String(input.city).trim() : null,
          country: input.country ? String(input.country).trim() : "Zimbabwe",
          areaId: input.area_id ? String(input.area_id) : null,
        },
      });
      const createdUsers: Array<{ email: string; full_name: string; role: string }> = [];
      for (const rawUser of siteUsers) {
        if (!rawUser || typeof rawUser !== "object") throw new BadRequestException("Each site user must be an object");
        const siteUser = rawUser as Record<string, unknown>;
        const email = String(siteUser.email ?? "").trim().toLowerCase();
        const password = String(siteUser.password ?? "");
        const fullName = String(siteUser.full_name ?? "").trim();
        const role = String(siteUser.role ?? AppRole.CLERK) as AppRole;
        if (!email || !fullName || password.length < 8) throw new BadRequestException("Site users require a name, email, and password of at least 8 characters");
        if (!Object.values(AppRole).includes(role)) throw new BadRequestException(`Invalid site user role: ${role}`);
        const roleRecord = await tx.role.findUnique({ where: { code: role } });
        if (!roleRecord) throw new BadRequestException(`Role is not configured: ${role}`);
        const user = await tx.user.create({
          data: {
            email,
            passwordHash: await argon2.hash(password),
            employee: { create: {
              fullName,
              employeeNo: siteUser.employee_no ? String(siteUser.employee_no).trim() : null,
              phone: siteUser.phone ? String(siteUser.phone).trim() : null,
              positionId: siteUser.position_id ? String(siteUser.position_id) : null,
              departmentId: siteUser.department_id ? String(siteUser.department_id) : null,
              locationId: location.id,
            } },
          },
        });
        await tx.userRole.create({ data: { userId: user.id, roleId: roleRecord.id } });
        await this.audit.record(tx, actor, { action: "site_user_created", entity: "user", entityId: user.id, newValue: { email, full_name: fullName, role, location_id: location.id } });
        createdUsers.push({ email, full_name: fullName, role });
      }
      await this.audit.record(tx, actor, {
        action: "location_created",
        entity: "location",
        entityId: location.id,
        newValue: { name: location.name, branch: location.branch, site_user_count: createdUsers.length },
      });
      return { ...location, site_users: createdUsers };
    });
  }
  categories() {
    return this.prisma.assetCategory
      .findMany({ where: { deletedAt: null }, orderBy: { name: "asc" } })
      .then((rows) =>
        rows.map((r) => ({
          id: r.id,
          name: r.name,
          code: r.code,
          description: r.description,
          default_useful_life: r.defaultUsefulLife,
          created_at: iso(r.createdAt),
        })),
      );
  }
  async createCategory(input: Record<string, unknown>, actor: RequestUser) {
    const name = String(input.name ?? "").trim();
    const code = String(input.code ?? "").trim();
    if (!name || !code) throw new BadRequestException("Category name and code are required");
    return this.prisma.$transaction(async (tx) => {
      const category = await tx.assetCategory.create({
        data: {
          name,
          code,
          description: input.description ? String(input.description).trim() : null,
          defaultUsefulLife: input.default_useful_life ? Number(input.default_useful_life) : 5,
        },
      });
      await this.audit.record(tx, actor, {
        action: "asset_category_created",
        entity: "asset_category",
        entityId: category.id,
        newValue: { name: category.name, code: category.code },
      });
      return category;
    });
  }
  suppliers(search?: string, active?: boolean) {
    const needle = search?.trim();
    return this.prisma.vendor
      .findMany({
        where: {
          deletedAt: null,
          ...(active === undefined ? {} : { isActive: active }),
          ...(needle
            ? {
                OR: [
                  { name: { contains: needle } },
                  { code: { contains: needle } },
                  { contactPerson: { contains: needle } },
                  { email: { contains: needle } },
                ],
              }
            : {}),
        },
        include: {
          _count: {
            select: { assets: true, purchaseOrders: true, maintenanceRecords: true, repairs: true },
          },
        },
        orderBy: { name: "asc" },
      })
      .then((rows) =>
        rows.map((r) => ({
          id: r.id,
          name: r.name,
          code: r.code,
          contact_person: r.contactPerson,
          email: r.email,
          phone: r.phone,
          address: r.address,
          city: r.city,
          country: r.country,
          website: r.website,
          tax_vat_number: r.taxVatNumber,
          is_active: r.isActive,
          notes: r.notes,
          asset_count: r._count.assets,
          created_at: iso(r.createdAt),
          updated_at: iso(r.updatedAt),
        })),
      );
  }

  async createSupplier(input: Record<string, unknown>, actor: RequestUser) {
    const name = String(input.name ?? "").trim();
    if (!name) throw new BadRequestException("Supplier name is required");
    return this.prisma.$transaction(async (tx) => {
      const vendor = await tx.vendor.create({
        data: {
          name,
          code: input.code ? String(input.code).trim() : null,
          contactPerson: input.contact_person ? String(input.contact_person).trim() : null,
          email: input.email ? String(input.email).trim() : null,
          phone: input.phone ? String(input.phone).trim() : null,
          address: input.address ? String(input.address).trim() : null,
          city: input.city ? String(input.city).trim() : null,
          country: input.country ? String(input.country).trim() : "Zimbabwe",
          website: input.website ? String(input.website).trim() : null,
          taxVatNumber: input.tax_vat_number ? String(input.tax_vat_number).trim() : null,
          notes: input.notes ? String(input.notes).trim() : null,
        },
      });
      await this.audit.record(tx, actor, {
        action: "supplier_created",
        entity: "vendor",
        entityId: vendor.id,
        newValue: { name: vendor.name, code: vendor.code },
      });
      return vendor;
    });
  }

  async updateSupplier(id: string, input: Record<string, unknown>, actor: RequestUser) {
    const current = await this.prisma.vendor.findFirst({ where: { id, deletedAt: null } });
    if (!current) throw new NotFoundException("Supplier not found");
    return this.prisma.$transaction(async (tx) => {
      const vendor = await tx.vendor.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: String(input.name).trim() } : {}),
          ...(input.code !== undefined
            ? { code: input.code ? String(input.code).trim() : null }
            : {}),
          ...(input.contact_person !== undefined
            ? { contactPerson: input.contact_person ? String(input.contact_person).trim() : null }
            : {}),
          ...(input.email !== undefined
            ? { email: input.email ? String(input.email).trim() : null }
            : {}),
          ...(input.phone !== undefined
            ? { phone: input.phone ? String(input.phone).trim() : null }
            : {}),
          ...(input.address !== undefined
            ? { address: input.address ? String(input.address).trim() : null }
            : {}),
          ...(input.city !== undefined
            ? { city: input.city ? String(input.city).trim() : null }
            : {}),
          ...(input.country !== undefined
            ? { country: input.country ? String(input.country).trim() : null }
            : {}),
          ...(input.website !== undefined
            ? { website: input.website ? String(input.website).trim() : null }
            : {}),
          ...(input.tax_vat_number !== undefined
            ? { taxVatNumber: input.tax_vat_number ? String(input.tax_vat_number).trim() : null }
            : {}),
          ...(input.is_active !== undefined ? { isActive: Boolean(input.is_active) } : {}),
          ...(input.notes !== undefined
            ? { notes: input.notes ? String(input.notes).trim() : null }
            : {}),
        },
      });
      await this.audit.record(tx, actor, {
        action:
          vendor.isActive === current.isActive
            ? "supplier_updated"
            : vendor.isActive
              ? "supplier_activated"
              : "supplier_deactivated",
        entity: "vendor",
        entityId: id,
        oldValue: { is_active: current.isActive },
        newValue: { is_active: vendor.isActive },
      });
      return vendor;
    });
  }

  brands(search?: string, active?: boolean) {
    const needle = search?.trim();
    return this.prisma.brand
      .findMany({
        where: {
          deletedAt: null,
          ...(active === undefined ? {} : { isActive: active }),
          ...(needle
            ? { OR: [{ name: { contains: needle } }, { code: { contains: needle } }] }
            : {}),
        },
        include: { _count: { select: { assets: true } } },
        orderBy: { name: "asc" },
      })
      .then((rows) =>
        rows.map((r) => ({
          id: r.id,
          name: r.name,
          code: r.code,
          description: r.description,
          is_active: r.isActive,
          asset_count: r._count.assets,
          created_at: iso(r.createdAt),
          updated_at: iso(r.updatedAt),
        })),
      );
  }

  async createBrand(input: Record<string, unknown>, actor: RequestUser) {
    const name = String(input.name ?? "").trim();
    if (!name) throw new BadRequestException("Brand name is required");
    return this.prisma.$transaction(async (tx) => {
      const brand = await tx.brand.create({
        data: {
          name,
          code: input.code ? String(input.code).trim() : null,
          description: input.description ? String(input.description).trim() : null,
        },
      });
      await this.audit.record(tx, actor, {
        action: "brand_created",
        entity: "brand",
        entityId: brand.id,
        newValue: { name: brand.name, code: brand.code },
      });
      return brand;
    });
  }

  async updateBrand(id: string, input: Record<string, unknown>, actor: RequestUser) {
    const current = await this.prisma.brand.findFirst({ where: { id, deletedAt: null } });
    if (!current) throw new NotFoundException("Brand not found");
    return this.prisma.$transaction(async (tx) => {
      const brand = await tx.brand.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: String(input.name).trim() } : {}),
          ...(input.code !== undefined
            ? { code: input.code ? String(input.code).trim() : null }
            : {}),
          ...(input.description !== undefined
            ? { description: input.description ? String(input.description).trim() : null }
            : {}),
          ...(input.is_active !== undefined ? { isActive: Boolean(input.is_active) } : {}),
        },
      });
      await this.audit.record(tx, actor, {
        action:
          brand.isActive === current.isActive
            ? "brand_updated"
            : brand.isActive
              ? "brand_activated"
              : "brand_deactivated",
        entity: "brand",
        entityId: id,
        oldValue: { is_active: current.isActive },
        newValue: { is_active: brand.isActive },
      });
      return brand;
    });
  }

  async people() {
    const rows = await this.prisma.employee.findMany({
      where: { deletedAt: null },
      include: { user: true, position: true, location: true },
      orderBy: { fullName: "asc" },
    });
    return rows.map((r) => ({
      id: r.id,
      user_id: r.userId,
      full_name: r.fullName,
      email: r.user?.email ?? "",
      employee_no: r.employeeNo,
      job_title: r.position?.name ?? "N/A",
      phone: r.phone,
      notes: r.notes,
      avatar_url: r.avatarUrl,
      department_id: r.departmentId,
      position_id: r.positionId,
      location_id: r.locationId,
      location_name: r.location?.name ?? null,
      is_active: r.isActive && (r.user?.isActive ?? true),
      created_at: iso(r.createdAt),
      updated_at: iso(r.updatedAt),
    }));
  }

  async roleAssignments() {
    const rows = await this.prisma.userRole.findMany({
      include: { role: true },
      orderBy: { createdAt: "asc" },
    });
    return rows.map((r) => ({
      id: r.id,
      user_id: r.userId,
      role: r.role.code,
      created_at: iso(r.createdAt),
    }));
  }

  async roles() {
    return this.prisma.role
      .findMany({
        include: { permissions: { include: { permission: true } } },
        orderBy: { name: "asc" },
      })
      .then((rows) =>
        rows.map((role) => ({
          id: role.id,
          code: role.code,
          name: role.name,
          description: role.description,
          permissions: role.permissions.map((entry) => entry.permission.code),
        })),
      );
  }

  async createRole(input: Record<string, unknown>, actor: RequestUser) {
    const name = String(input.name ?? "").trim();
    const code = String(input.code ?? "").trim();
    if (!name || !code) throw new BadRequestException("Role name and code are required");

    const roleCode = code as AppRole;
    if (!Object.values(AppRole).includes(roleCode)) {
      throw new BadRequestException(`Unsupported role code: ${code}`);
    }

    const existing = await this.prisma.role.findUnique({ where: { code: roleCode } });
    if (existing) throw new BadRequestException(`Role already exists: ${code}`);

    return this.prisma.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: {
          code: roleCode,
          name,
          description: input.description ? String(input.description).trim() : null,
        },
      });

      await this.audit.record(tx, actor, {
        action: "role_created",
        entity: "role",
        entityId: role.id,
        newValue: { code: role.code, name: role.name },
      });

      return {
        id: role.id,
        code: role.code,
        name: role.name,
        description: role.description,
        permissions: [],
      };
    });
  }

  async updateRole(code: string, input: Record<string, unknown>, actor: RequestUser) {
    const roleCode = code as AppRole;
    const role = await this.prisma.role.findUnique({ where: { code: roleCode } });
    if (!role) throw new NotFoundException(`Role not found: ${code}`);

    const name = input.name !== undefined ? String(input.name ?? "").trim() : role.name;
    if (!name) throw new BadRequestException("Role name is required");

    const description =
      input.description !== undefined
        ? input.description
          ? String(input.description).trim()
          : null
        : role.description;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.role.update({
        where: { id: role.id },
        data: { name, description },
      });

      const permissions = await tx.rolePermission.findMany({
        where: { roleId: updated.id },
        select: { permission: true },
      });

      await this.audit.record(tx, actor, {
        action: "role_updated",
        entity: "role",
        entityId: updated.id,
        newValue: { code: updated.code, name: updated.name },
      });

      return {
        id: updated.id,
        code: updated.code,
        name: updated.name,
        description: updated.description,
        permissions: permissions.map((entry) => entry.permission.code),
      };
    });
  }

  async rolePermissions() {
    const [permissions, roles] = await Promise.all([
      this.prisma.permission.findMany({ orderBy: { code: "asc" } }),
      this.prisma.role.findMany({
        include: { permissions: { include: { permission: true } } },
        orderBy: { name: "asc" },
      }),
    ]);
    return {
      permissions: permissions.map((permission) => {
        const meta = DEFAULT_PERMISSION_DEFS.find((item) => item.code === permission.code);
        return {
          id: permission.id,
          code: permission.code,
          description: permission.description,
          group: meta?.group ?? "General",
          label: meta?.label ?? permission.code,
        };
      }),
      roles: roles.map((role) => ({
        id: role.id,
        code: role.code,
        name: role.name,
        permissions: role.permissions.map((entry) => entry.permission.code),
      })),
    };
  }

  async setRolePermissions(roleCode: AppRole, permissionCodes: string[] | undefined, actor: RequestUser) {
    const normalized = Array.from(new Set((permissionCodes ?? []).filter(Boolean)))
      .map((code) => String(code).trim())
      .filter(Boolean);
    const role = await this.prisma.role.findUnique({ where: { code: roleCode } });
    if (!role) throw new NotFoundException(`Role not found: ${roleCode}`);
    const permissionRecords = await this.prisma.permission.findMany({
      where: { code: { in: normalized } },
    });
    const missing = normalized.filter((code) => !permissionRecords.some((permission) => permission.code === code));
    if (missing.length) throw new BadRequestException(`Unknown permissions: ${missing.join(", ")}`);

    await this.prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
      if (normalized.length) {
        await tx.rolePermission.createMany({
          data: permissionRecords.map((permission) => ({ roleId: role.id, permissionId: permission.id })),
        });
      }
      await this.audit.record(tx, actor, {
        action: "role_permissions_updated",
        entity: "role",
        entityId: role.id,
        newValue: { role: role.code, permissions: normalized },
      });
    });

    return this.rolePermissions();
  }

  async setRole(userId: string, role: AppRole, actor: RequestUser) {
    const target = await this.prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
    if (!target) throw new NotFoundException("User not found");
    await this.prisma.$transaction(async (tx) => {
      const targetRole = await tx.role.findUniqueOrThrow({ where: { code: role } });
      await tx.userRole.deleteMany({ where: { userId } });
      await tx.userRole.create({ data: { userId, roleId: targetRole.id } });
      await this.audit.record(tx, actor, {
        action: "role_changed",
        entity: "user",
        entityId: userId,
        newValue: { role },
      });
    });
  }

  async updateEmployee(id: string, input: Record<string, unknown>, actor: RequestUser) {
    const current = await this.prisma.employee.findFirst({
      where: { id, deletedAt: null },
      include: { user: true },
    });
    if (!current) throw new NotFoundException("Employee not found");
    const fullName =
      input.full_name === undefined ? current.fullName : String(input.full_name).trim();
    if (!fullName) throw new BadRequestException("Full name is required");
    const isActive = input.is_active === undefined ? current.isActive : Boolean(input.is_active);
    return this.prisma.$transaction(async (tx) => {
      const employee = await tx.employee.update({
        where: { id },
        data: {
          fullName,
          ...(input.employee_no !== undefined
            ? { employeeNo: input.employee_no ? String(input.employee_no).trim() : null }
            : {}),
          ...(input.position_id !== undefined
            ? { positionId: input.position_id ? String(input.position_id) : null }
            : {}),
          ...(input.department_id !== undefined
            ? { departmentId: input.department_id ? String(input.department_id) : null }
            : {}),
          ...(input.phone !== undefined
            ? { phone: input.phone ? String(input.phone).trim() : null }
            : {}),
          ...(input.notes !== undefined
            ? { notes: input.notes ? String(input.notes).trim() : null }
            : {}),
          isActive,
        },
      });
      if (current.userId)
        await tx.user.update({ where: { id: current.userId }, data: { isActive } });
      await this.audit.record(tx, actor, {
        action:
          isActive === current.isActive
            ? "employee_updated"
            : isActive
              ? "user_activated"
              : "user_deactivated",
        entity: "employee",
        entityId: id,
        oldValue: {
          full_name: current.fullName,
          is_active: current.isActive,
          department_id: current.departmentId,
        },
        newValue: {
          full_name: employee.fullName,
          is_active: employee.isActive,
          department_id: employee.departmentId,
        },
      });
      return {
        id: employee.id,
        full_name: employee.fullName,
        employee_no: employee.employeeNo,
        phone: employee.phone,
        notes: employee.notes,
        department_id: employee.departmentId,
        position_id: employee.positionId,
        is_active: employee.isActive,
        updated_at: iso(employee.updatedAt),
      };
    });
  }

  async updateMyProfile(user: RequestUser, input: Record<string, unknown>) {
    if (!user.employeeId) throw new BadRequestException("Account has no employee profile");
    const updated = await this.prisma.$transaction(async (tx) => {
      const employee = await tx.employee.update({
        where: { id: user.employeeId! },
        data: {
          ...(input.full_name !== undefined ? { fullName: String(input.full_name).trim() } : {}),
          ...(input.notes !== undefined ? { notes: String(input.notes ?? "") || null } : {}),
        },
      });
      await this.audit.record(tx, user, {
        action: "profile_updated",
        entity: "employee",
        entityId: employee.id,
      });
      return employee;
    });
    return {
      id: updated.id,
      full_name: updated.fullName,
      notes: updated.notes,
      updated_at: iso(updated.updatedAt),
    };
  }

  async settings() {
    const rows = await this.prisma.setting.findMany({ orderBy: { key: "asc" } });
    return rows.map((row) => ({ key: row.key, value: row.value, updated_at: iso(row.updatedAt) }));
  }

  async notifications(user: RequestUser) {
    const rows = await this.prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    const requestNumbers = [
      ...new Set(
        rows
          .filter((row) => row.kind === "approval")
          .map((row) => row.body?.match(/(?:AR|RR)-\d{4}-\d{6}/)?.[0])
          .filter((number): number is string => Boolean(number)),
      ),
    ];
    const completedRequests = requestNumbers.length
      ? await this.prisma.assetRequest.findMany({
          where: { requestNumber: { in: requestNumbers }, status: RequestStatus.COMPLETED },
          select: { requestNumber: true },
        })
      : [];
    const completedNumbers = new Set(completedRequests.map((request) => request.requestNumber));
    const staleNotificationIds = rows
      .filter(
        (row) => row.body && [...completedNumbers].some((number) => row.body!.includes(number)),
      )
      .map((row) => row.id);
    const assignmentAssetIds = rows
      .filter((row) => row.kind === "assignment" && row.assetId)
      .map((row) => row.assetId as string);
    const pendingAssignmentAssetIds = user.employeeId && assignmentAssetIds.length
      ? new Set(
          (
            await this.prisma.assetAssignment.findMany({
              where: {
                employeeId: user.employeeId,
                assetId: { in: assignmentAssetIds },
                isActive: true,
                returnedDate: null,
                acceptanceStatus: "PENDING_ACCEPTANCE",
              },
              select: { assetId: true },
            })
          ).map((assignment) => assignment.assetId),
        )
      : new Set<string>();
    const staleAssignmentNotificationIds = rows
      .filter(
        (row) => row.kind === "assignment" && (!row.assetId || !pendingAssignmentAssetIds.has(row.assetId)),
      )
      .map((row) => row.id);
    staleNotificationIds.push(...staleAssignmentNotificationIds);
    if (staleNotificationIds.length) {
      await this.prisma.notification.deleteMany({
        where: { userId: user.id, id: { in: staleNotificationIds } },
      });
    }
    return rows
      .filter((row) => !staleNotificationIds.includes(row.id))
      .map((row) => ({
        id: row.id,
        user_id: row.userId,
        title: row.title,
        body: row.body,
        kind: row.kind,
        asset_id: row.assetId,
        is_read: row.isRead,
        created_at: iso(row.createdAt),
      }));
  }

  async markNotificationsRead(user: RequestUser) {
    await this.prisma.notification.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true },
    });
  }

  async createNotification(
    userId: string,
    title: string,
    body: string | undefined,
    kind: string | undefined,
    assetId: string | undefined,
  ) {
    return this.prisma.notification.create({
      data: { userId, title, body, kind: kind ?? "info", assetId },
    });
  }

  // Organizational Hierarchy
  async regions() {
    const rows = await this.prisma.region.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      code: r.code,
      description: r.description,
      is_active: r.isActive,
      created_at: iso(r.createdAt),
      updated_at: iso(r.updatedAt),
    }));
  }

  async areas(regionId?: string) {
    const rows = await this.prisma.area.findMany({
      where: { isActive: true, ...(regionId && { regionId }) },
      include: { region: true },
      orderBy: { name: "asc" },
    });
    return rows.map((r) => ({
      id: r.id,
      region_id: r.regionId,
      region_name: r.region.name,
      name: r.name,
      code: r.code,
      description: r.description,
      is_active: r.isActive,
      created_at: iso(r.createdAt),
      updated_at: iso(r.updatedAt),
    }));
  }

  async positions() {
    const rows = await this.prisma.position.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      code: r.code,
      description: r.description,
      is_active: r.isActive,
      created_at: iso(r.createdAt),
      updated_at: iso(r.updatedAt),
    }));
  }

  async organizationHierarchy() {
    const regions = await this.prisma.region.findMany({
      where: { isActive: true },
      include: {
        areas: { where: { isActive: true } },
        departments: {
          include: { employees: { include: { position: true, subordinates: true } } },
        },
      },
      orderBy: { name: "asc" },
    });
    return regions.map((region) => ({
      id: region.id,
      name: region.name,
      code: region.code,
      areas: region.areas.map((area) => ({ id: area.id, name: area.name, code: area.code })),
      departments: region.departments.map((dept) => ({
        id: dept.id,
        name: dept.name,
        code: dept.code,
        employees: dept.employees
          .filter((e) => !e.deletedAt)
          .map((emp) => ({
            id: emp.id,
            name: emp.fullName,
            position: emp.position?.name ?? "N/A",
            supervisorId: emp.supervisorId,
            subordinateCount: emp.subordinates.length,
          })),
      })),
    }));
  }

  async createRegion(data: Record<string, unknown>, actor: RequestUser) {
    return this.prisma.$transaction(async (tx) => {
      const region = await tx.region.create({
        data: {
          name: String(data.name).trim(),
          code: String(data.code).trim(),
          description: data.description ? String(data.description) : null,
          isActive: true,
        },
      });
      await this.audit.record(tx, actor, {
        action: "region_created",
        entity: "region",
        entityId: region.id,
        newValue: { name: region.name, code: region.code },
      });
      return region;
    });
  }

  async updateRegion(id: string, data: Record<string, unknown>, actor: RequestUser) {
    return this.prisma.$transaction(async (tx) => {
      const region = await tx.region.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: String(data.name).trim() } : {}),
          ...(data.description !== undefined
            ? { description: data.description ? String(data.description) : null }
            : {}),
          ...(data.is_active !== undefined ? { isActive: Boolean(data.is_active) } : {}),
        },
      });
      await this.audit.record(tx, actor, {
        action: "region_updated",
        entity: "region",
        entityId: region.id,
        newValue: data as unknown as Prisma.InputJsonValue,
      });
      return region;
    });
  }

  async createArea(data: Record<string, unknown>, actor: RequestUser) {
    return this.prisma.$transaction(async (tx) => {
      const area = await tx.area.create({
        data: {
          regionId: String(data.region_id),
          name: String(data.name).trim(),
          code: String(data.code).trim(),
          description: data.description ? String(data.description) : null,
          isActive: true,
        },
      });
      await this.audit.record(tx, actor, {
        action: "area_created",
        entity: "area",
        entityId: area.id,
        newValue: { name: area.name, code: area.code },
      });
      return area;
    });
  }

  async updateArea(id: string, data: Record<string, unknown>, actor: RequestUser) {
    return this.prisma.$transaction(async (tx) => {
      const area = await tx.area.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: String(data.name).trim() } : {}),
          ...(data.description !== undefined
            ? { description: data.description ? String(data.description) : null }
            : {}),
          ...(data.is_active !== undefined ? { isActive: Boolean(data.is_active) } : {}),
        },
      });
      await this.audit.record(tx, actor, {
        action: "area_updated",
        entity: "area",
        entityId: area.id,
        newValue: data as unknown as Prisma.InputJsonValue,
      });
      return area;
    });
  }

  async createPosition(data: Record<string, unknown>, actor: RequestUser) {
    return this.prisma.$transaction(async (tx) => {
      const position = await tx.position.create({
        data: {
          name: String(data.name).trim(),
          code: String(data.code).trim(),
          description: data.description ? String(data.description) : null,
          isActive: true,
        },
      });
      await this.audit.record(tx, actor, {
        action: "position_created",
        entity: "position",
        entityId: position.id,
        newValue: { name: position.name, code: position.code },
      });
      return position;
    });
  }

  async updatePosition(id: string, data: Record<string, unknown>, actor: RequestUser) {
    return this.prisma.$transaction(async (tx) => {
      const position = await tx.position.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: String(data.name).trim() } : {}),
          ...(data.description !== undefined
            ? { description: data.description ? String(data.description) : null }
            : {}),
          ...(data.is_active !== undefined ? { isActive: Boolean(data.is_active) } : {}),
        },
      });
      await this.audit.record(tx, actor, {
        action: "position_updated",
        entity: "position",
        entityId: position.id,
        newValue: data as unknown as Prisma.InputJsonValue,
      });
      return position;
    });
  }
}
