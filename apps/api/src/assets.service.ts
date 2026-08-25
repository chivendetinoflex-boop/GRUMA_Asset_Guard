import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AssetCondition, AssetStatus, AssignmentAcceptanceStatus, AuditResult, DepreciationMethod, MaintenanceStatus, Prisma, RepairStatus } from '@prisma/client';
import { AuditService } from './audit.service';
import { RequestUser } from './common/current-user.decorator';
import { PrismaService } from './prisma/prisma.service';

const managerRoles = ['system_admin', 'ict_admin', 'finance_officer'];
const oversightRoles = ['system_admin', 'ict_admin', 'SYSTEM_ADMINISTRATOR', 'SUPER_USER'];
const repairOversightRoles = ['system_admin', 'ict_admin', 'SYSTEM_ADMINISTRATOR'];
const day = (value?: string | Date | null) => (value ? new Date(value) : null);
const date = (value?: Date | null) => (value ? value.toISOString().slice(0, 10) : null);
const decimal = (value: unknown) => {
  if (value == null) return null;
  if (value instanceof Prisma.Decimal) return Number(value);
  return value;
};
const nullable = (value: unknown) => (value === '' || value === undefined ? null : value as string);

@Injectable()
export class AssetsService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async assets(filters: { status?: AssetStatus; departmentId?: string; locationId?: string; search?: string } = {}) {
    const search = filters.search?.trim();
    const rows = await this.prisma.asset.findMany({
      where: {
        deletedAt: null,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
        ...(filters.locationId ? { locationId: filters.locationId } : {}),
        ...(search ? { OR: [{ assetTag: { contains: search } }, { name: { contains: search } }, { serialNumber: { contains: search } }, { brand: { contains: search } }] } : {}),
      },
      include: { category: true, brandRecord: true, department: true, location: true, vendor: true, custodian: { include: { user: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.asset(row));
  }

  async assetById(id: string) {
    const row = await this.prisma.asset.findFirst({
      where: { id, deletedAt: null },
      include: { category: true, brandRecord: true, department: true, location: true, vendor: true, custodian: { include: { user: true } } },
    });
    if (!row) throw new NotFoundException('Asset not found');
    return this.asset(row);
  }

  async create(input: Record<string, unknown>, user: RequestUser) {
    const name = String(input.name ?? '').trim();
    if (!name) throw new BadRequestException('Asset name is required');
    return this.prisma.$transaction(async (tx) => {
      const requestId = nullable(input.request_id);
      const request = requestId ? await tx.assetRequest.findUnique({ where: { id: requestId } }) : null;
      if (requestId && !request) throw new BadRequestException('The selected requisition was not found');
      if (request && request.type !== 'ASSET_REQUISITION') throw new BadRequestException('Only asset requisitions can be fulfilled by asset registration');
      if (request && ['COMPLETED', 'REJECTED', 'ADMIN_REJECTED'].includes(request.status)) throw new BadRequestException('The selected requisition is already closed');
      const custodianId = nullable(input.custodian_id) ?? request?.originatorId ?? null;
      const custodian = custodianId
        ? await tx.employee.findFirst({ where: { id: custodianId, isActive: true, deletedAt: null }, include: { user: true } })
        : null;
      if (custodianId && !custodian) throw new BadRequestException('Select an active employee from the organisation');
      const departmentId = nullable(input.department_id) ?? custodian?.departmentId ?? null;
      const locationId = nullable(input.location_id);
      if (request?.departmentId && request.departmentId !== departmentId) throw new BadRequestException('The asset department must match the requisition');
      if (request?.locationId && request.locationId !== locationId) throw new BadRequestException('The asset location must match the requisition');

      const sequence = await tx.assetTagSequence.upsert({ where: { id: 1 }, create: { id: 1, nextValue: 1002 }, update: { nextValue: { increment: 1 } } });
      const assetTag = `GRUMA-${String(sequence.nextValue - 1).padStart(6, '0')}`;
      const created = await tx.asset.create({
        data: {
          assetTag,
          name,
          categoryId: nullable(input.category_id), brandId: nullable(input.brand_id), brand: nullable(input.brand), model: nullable(input.model),
          serialNumber: nullable(input.serial_number), manufacturer: nullable(input.manufacturer), barcode: nullable(input.barcode),
          purchaseDate: day(input.purchase_date as string), purchaseCost: input.purchase_cost == null || input.purchase_cost === '' ? null : new Prisma.Decimal(String(input.purchase_cost)),
          currency: String(input.currency ?? 'USD'), vendorId: nullable(input.supplier_id ?? input.vendor_id), purchaseOrderId: nullable(input.purchase_order_id),
          warrantyExpiry: day(input.warranty_expiry as string), departmentId, locationId,
          custodianId, condition: (input.condition as AssetCondition) ?? 'good', status: custodianId ? 'assigned' : (input.status as AssetStatus) ?? 'available',
          usefulLifeYears: Number(input.useful_life_years ?? 5), depreciationMethod: (input.depreciation_method as DepreciationMethod) ?? 'straight_line',
          residualValue: new Prisma.Decimal(String(input.residual_value ?? 0)), photoPath: nullable(input.photo_url ?? input.photo_path), invoicePath: nullable(input.invoice_url ?? input.invoice_path),
          notes: nullable(input.notes), nextMaintenanceDate: day(input.next_maintenance_date as string), createdById: user.employeeId,
        },
      });
      if (custodianId) {
        await tx.assetAssignment.create({
          data: {
            assetId: created.id,
            employeeId: custodianId,
            departmentId: created.departmentId,
            assignedDate: day(input.assigned_date as string) ?? new Date(),
            expectedReturnDate: day(input.expected_return_date as string),
            notes: nullable(input.assignment_notes),
            isActive: true,
            activeAssetId: created.id,
            acceptanceStatus: AssignmentAcceptanceStatus.PENDING_ACCEPTANCE,
            createdById: user.employeeId,
          },
        });
        if (custodian?.user?.id) {
          await tx.notification.create({
            data: {
              userId: custodian.user.id,
              title: 'Asset assignment pending acceptance',
              body: `${created.assetTag} has been assigned to you. Please accept custody of ${created.name}.`,
              kind: 'assignment',
              assetId: created.id,
            },
          });
        }
      }
      if (request) {
        await tx.assetRequest.update({
          where: { id: request.id },
          data: { assetId: created.id, assetTag, status: 'ALLOCATED' },
        });
        await tx.requestHistory.create({
          data: {
            requestId: request.id,
            userId: user.employeeId!,
            role: user.roles[0] ?? 'unknown',
            action: 'allocated_by_asset_registration',
            previousStatus: request.status,
            newStatus: 'ALLOCATED',
            comment: `Allocated asset ${assetTag}; awaiting originator acceptance`,
          },
        });
        await this.audit.record(tx, user, {
          action: 'request_fulfilled',
          entity: 'asset_request',
          entityId: request.id,
          assetTag,
          newValue: { status: 'ALLOCATED', asset_id: created.id },
        });
      }
      await this.audit.record(tx, user, { action: 'created', entity: 'asset', entityId: created.id, assetTag, newValue: { name: created.name, status: created.status, custodian_id: custodianId } });
      return { id: created.id, asset_tag: assetTag, name: created.name };
    });
  }

  async update(id: string, input: Record<string, unknown>, user: RequestUser) {
    const prior = await this.prisma.asset.findFirst({ where: { id, deletedAt: null } });
    if (!prior) throw new NotFoundException('Asset not found');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.asset.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: String(input.name).trim() } : {}),
          ...(input.status !== undefined ? { status: input.status as AssetStatus } : {}),
          ...(input.condition !== undefined ? { condition: input.condition as AssetCondition } : {}),
          ...(input.department_id !== undefined ? { departmentId: nullable(input.department_id) } : {}),
          ...(input.location_id !== undefined ? { locationId: nullable(input.location_id) } : {}),
          ...(input.brand_id !== undefined ? { brandId: nullable(input.brand_id) } : {}),
          ...(input.custodian_id !== undefined ? { custodianId: nullable(input.custodian_id) } : {}),
          ...(input.notes !== undefined ? { notes: nullable(input.notes) } : {}),
          ...(input.next_maintenance_date !== undefined ? { nextMaintenanceDate: day(input.next_maintenance_date as string) } : {}),
        },
      });
      await this.audit.record(tx, user, { action: 'updated', entity: 'asset', entityId: id, assetTag: prior.assetTag, oldValue: { status: prior.status }, newValue: { status: updated.status } });
      return this.asset(updated);
    });
  }

  async retire(id: string, user: RequestUser) {
    const prior = await this.prisma.asset.findFirst({ where: { id, deletedAt: null } });
    if (!prior) throw new NotFoundException('Asset not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.asset.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.audit.record(tx, user, { action: 'soft_deleted', entity: 'asset', entityId: id, assetTag: prior.assetTag });
    });
  }

  async assignments(user: RequestUser, assetId?: string) {
    const canOverseeAll = user.roles.some((role) => repairOversightRoles.includes(role));
    const where = assetId
      ? canOverseeAll
        ? { assetId }
        : { assetId, employeeId: user.employeeId ?? '__none__' }
      : canOverseeAll
        ? {}
        : { employeeId: user.employeeId ?? '__none__' };
    const rows = await this.prisma.assetAssignment.findMany({
      where, include: { asset: true, employee: true, department: true }, orderBy: { assignedDate: 'desc' },
    });
    return rows.map((row) => ({ ...this.snake(row), asset: row.asset && { id: row.asset.id, asset_tag: row.asset.assetTag, name: row.asset.name }, employee: row.employee && { id: row.employee.id, full_name: row.employee.fullName }, department: row.department && { id: row.department.id, name: row.department.name } }));
  }

  async assign(assetId: string, input: Record<string, unknown>, user: RequestUser) {
    const existing = await this.prisma.asset.findFirst({ where: { id: assetId, deletedAt: null } });
    if (!existing) throw new NotFoundException('Asset not found');
    return this.prisma.$transaction(async (tx) => {
      const requestId = nullable(input.request_id);
      const request = requestId ? await tx.assetRequest.findUnique({ where: { id: requestId } }) : null;
      if (requestId && !request) throw new BadRequestException('The selected requisition was not found');
      if (request && request.type !== 'ASSET_REQUISITION') throw new BadRequestException('Only asset requisitions can be linked to an assignment');
      if (request && ['COMPLETED', 'REJECTED', 'ADMIN_REJECTED'].includes(request.status)) throw new BadRequestException('The selected requisition is already closed');
      const employeeId = request?.originatorId ?? nullable(input.employee_id);
      if (!employeeId) throw new BadRequestException('An employee is required for assignment');
      await tx.assetAssignment.updateMany({ where: { assetId, isActive: true }, data: { isActive: false, activeAssetId: null, returnedDate: new Date() } });
      const employee = await tx.employee.findFirst({ where: { id: employeeId, isActive: true, deletedAt: null }, include: { user: true } });
      if (!employee) throw new BadRequestException('Select an active employee from the organisation');
      if (request?.departmentId && request.departmentId !== (nullable(input.department_id) ?? employee.departmentId)) {
        throw new BadRequestException('The assignment department must match the requisition');
      }
      const assignment = await tx.assetAssignment.create({ data: { assetId, employeeId, departmentId: nullable(input.department_id) ?? existing.departmentId, assignedDate: day(input.assigned_date as string) ?? new Date(), expectedReturnDate: day(input.expected_return_date as string), notes: nullable(input.notes), isActive: true, activeAssetId: assetId, acceptanceStatus: AssignmentAcceptanceStatus.PENDING_ACCEPTANCE, createdById: user.employeeId } });
      if (employee.user?.id) {
        await tx.notification.create({ data: { userId: employee.user.id, title: 'Asset assignment pending acceptance', body: `${existing.assetTag} has been assigned to you. Please accept custody of ${existing.name}.`, kind: 'assignment', assetId } });
      }
      await tx.asset.update({ where: { id: assetId }, data: { custodianId: employeeId, departmentId: nullable(input.department_id) ?? existing.departmentId, locationId: nullable(input.location_id) ?? existing.locationId, status: 'assigned' } });
      if (request) {
        await tx.assetRequest.update({
          where: { id: request.id },
          data: { assetId, assetTag: existing.assetTag, status: 'ALLOCATED' },
        });
        await tx.notification.deleteMany({
          where: { kind: 'approval', body: { contains: request.requestNumber } },
        });
        await tx.requestHistory.create({
          data: {
            requestId: request.id,
            userId: user.employeeId!,
            role: user.roles[0] ?? 'unknown',
            action: 'allocated_by_assignment',
            previousStatus: request.status,
            newStatus: 'ALLOCATED',
            comment: `Allocated asset ${existing.assetTag}; awaiting originator acceptance`,
          },
        });
      }
      await this.audit.record(tx, user, { action: 'assigned', entity: 'asset_assignment', entityId: assignment.id, assetTag: existing.assetTag, newValue: { employee_id: employeeId } });
      return this.snake(assignment);
    });
  }

  async acceptAssignment(assignmentId: string, user: RequestUser) {
    if (!user.employeeId) throw new BadRequestException('Account has no employee profile');
    return this.prisma.$transaction(async (tx) => {
      const assignment = await tx.assetAssignment.findUnique({ where: { id: assignmentId }, include: { asset: true } });
      if (!assignment) throw new NotFoundException('Assignment not found');
      if (assignment.employeeId !== user.employeeId) throw new BadRequestException('Only the assigned employee can accept this assignment');
      if (!assignment.isActive || assignment.returnedDate) throw new BadRequestException('This assignment is no longer active');
      if (assignment.acceptanceStatus !== AssignmentAcceptanceStatus.PENDING_ACCEPTANCE) throw new BadRequestException('This assignment has already been processed');
      const accepted = await tx.assetAssignment.update({ where: { id: assignmentId }, data: { acceptanceStatus: AssignmentAcceptanceStatus.ACCEPTED, acceptedAt: new Date(), acceptedById: user.employeeId } });
      const request = await tx.assetRequest.findFirst({ where: { assetId: assignment.assetId, status: 'ALLOCATED' } });
      if (request) {
        await tx.assetRequest.update({ where: { id: request.id }, data: { status: 'COMPLETED' } });
        await tx.requestHistory.create({
          data: {
            requestId: request.id,
            userId: user.employeeId!,
            role: user.roles[0] ?? 'employee',
            action: 'originator_accepted_asset',
            previousStatus: 'ALLOCATED',
            newStatus: 'COMPLETED',
            comment: `Originator accepted asset ${assignment.asset.assetTag}`,
          },
        });
      }
      await tx.notification.deleteMany({
        where: {
          userId: user.id,
          assetId: assignment.assetId,
          kind: 'assignment',
        },
      });
      await this.audit.record(tx, user, { action: 'assignment_accepted', entity: 'asset_assignment', entityId: assignmentId, assetTag: assignment.asset.assetTag, newValue: { acceptance_status: accepted.acceptanceStatus } });
      return this.snake(accepted);
    });
  }

  async rejectAssignment(assignmentId: string, user: RequestUser) {
    if (!user.employeeId) throw new BadRequestException('Account has no employee profile');
    return this.prisma.$transaction(async (tx) => {
      const assignment = await tx.assetAssignment.findUnique({ where: { id: assignmentId }, include: { asset: true } });
      if (!assignment) throw new NotFoundException('Assignment not found');
      if (assignment.employeeId !== user.employeeId) throw new BadRequestException('Only the assigned employee can reject this assignment');
      if (!assignment.isActive || assignment.returnedDate) throw new BadRequestException('This assignment is no longer active');
      if (assignment.acceptanceStatus !== AssignmentAcceptanceStatus.PENDING_ACCEPTANCE) throw new BadRequestException('This assignment has already been processed');
      const rejected = await tx.assetAssignment.update({
        where: { id: assignmentId },
        data: { acceptanceStatus: AssignmentAcceptanceStatus.DECLINED, isActive: false, activeAssetId: null, returnedDate: new Date() },
      });
      await tx.asset.update({ where: { id: assignment.assetId }, data: { custodianId: null, status: 'available' } });
      await tx.notification.deleteMany({ where: { userId: user.id, assetId: assignment.assetId, kind: 'assignment' } });
      await this.audit.record(tx, user, { action: 'assignment_rejected', entity: 'asset_assignment', entityId: assignmentId, assetTag: assignment.asset.assetTag, newValue: { acceptance_status: rejected.acceptanceStatus } });
      return this.snake(rejected);
    });
  }

  async returnAsset(assetId: string, user: RequestUser) {
    const asset = await this.prisma.asset.findFirst({ where: { id: assetId, deletedAt: null } });
    if (!asset) throw new NotFoundException('Asset not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.assetAssignment.updateMany({ where: { assetId, isActive: true }, data: { isActive: false, activeAssetId: null, returnedDate: new Date() } });
      await tx.asset.update({ where: { id: assetId }, data: { custodianId: null, status: 'available' } });
      await this.audit.record(tx, user, { action: 'returned', entity: 'asset', entityId: assetId, assetTag: asset.assetTag });
    });
  }

  async movements(assetId?: string) {
    const rows = await this.prisma.assetMovement.findMany({
      where: assetId ? { assetId } : {},
      include: { asset: true, fromEmployee: true, toEmployee: true, fromDepartment: true, toDepartment: true, fromLocation: true, toLocation: true },
      orderBy: { movementDate: 'desc' },
    });
    return rows.map((row) => ({
      ...this.snake(row), transfer_date: date(row.movementDate),
      asset: { id: row.asset.id, asset_tag: row.asset.assetTag, name: row.asset.name },
      from_employee: row.fromEmployee && { full_name: row.fromEmployee.fullName }, to_employee: row.toEmployee && { full_name: row.toEmployee.fullName },
      from_department: row.fromDepartment && { name: row.fromDepartment.name }, to_department: row.toDepartment && { name: row.toDepartment.name },
      from_location: row.fromLocation && { name: row.fromLocation.name }, to_location: row.toLocation && { name: row.toLocation.name },
    }));
  }

  async move(assetId: string, input: Record<string, unknown>, user: RequestUser) {
    const asset = await this.prisma.asset.findFirst({ where: { id: assetId, deletedAt: null } });
    if (!asset) throw new NotFoundException('Asset not found');
    return this.prisma.$transaction(async (tx) => {
      const movement = await tx.assetMovement.create({
        data: {
          assetId, movementType: 'transfer', fromEmployeeId: asset.custodianId, toEmployeeId: nullable(input.to_employee_id),
          fromDepartmentId: asset.departmentId, toDepartmentId: nullable(input.to_department_id), fromLocationId: asset.locationId,
          toLocationId: nullable(input.to_location_id), movementDate: day(input.transfer_date as string) ?? new Date(), reason: nullable(input.reason), notes: nullable(input.notes), createdById: user.employeeId,
        },
      });
      await tx.asset.update({ where: { id: assetId }, data: { custodianId: nullable(input.to_employee_id) ?? asset.custodianId, departmentId: nullable(input.to_department_id) ?? asset.departmentId, locationId: nullable(input.to_location_id) ?? asset.locationId } });
      await this.audit.record(tx, user, { action: 'transferred', entity: 'asset_movement', entityId: movement.id, assetTag: asset.assetTag, newValue: input as Prisma.InputJsonValue });
      return this.snake(movement);
    });
  }

  async maintenance(assetId?: string) {
    const rows = await this.prisma.maintenanceRecord.findMany({ where: assetId ? { assetId } : {}, include: { asset: true }, orderBy: { serviceDate: 'desc' } });
    return rows.map((row) => ({ ...this.snake(row), asset: { id: row.asset.id, asset_tag: row.asset.assetTag, name: row.asset.name } }));
  }

  async addMaintenance(assetId: string, input: Record<string, unknown>, user: RequestUser) {
    const asset = await this.prisma.asset.findFirst({ where: { id: assetId, deletedAt: null } });
    if (!asset) throw new NotFoundException('Asset not found');
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.maintenanceRecord.create({ data: { assetId, maintenanceType: String(input.maintenance_type ?? 'preventive'), vendorId: nullable(input.vendor_id), vendorName: nullable(input.vendor), technician: nullable(input.technician), cost: new Prisma.Decimal(String(input.cost ?? 0)), serviceDate: day(input.service_date as string) ?? new Date(), nextMaintenanceDate: day(input.next_maintenance_date as string), status: (input.status as MaintenanceStatus) ?? 'scheduled', notes: nullable(input.notes), createdById: user.employeeId } });
      if (record.nextMaintenanceDate) await tx.asset.update({ where: { id: assetId }, data: { nextMaintenanceDate: record.nextMaintenanceDate } });
      await this.audit.record(tx, user, { action: 'maintenance_logged', entity: 'maintenance_record', entityId: record.id, assetTag: asset.assetTag, newValue: input as Prisma.InputJsonValue });
      return this.snake(record);
    });
  }

  async repairs(assetId: string | undefined, user: RequestUser) {
    const canOverseeAll = user.roles.some((role) => oversightRoles.includes(role));
    const rows = await this.prisma.repair.findMany({
      where: {
        ...(assetId ? { assetId } : {}),
        ...(!canOverseeAll ? { createdById: user.employeeId ?? '__none__' } : {}),
      },
      include: { asset: true },
      orderBy: { reportedDate: 'desc' },
    });
    return rows.map((row) => ({ ...this.snake(row), asset: { id: row.asset.id, asset_tag: row.asset.assetTag, name: row.asset.name } }));
  }

  async addRepair(assetId: string, input: Record<string, unknown>, user: RequestUser) {
    const asset = await this.prisma.asset.findFirst({ where: { id: assetId, deletedAt: null } });
    if (!asset) throw new NotFoundException('Asset not found');
    const faultDescription = String(input.fault_description ?? '').trim();
    if (!faultDescription) throw new BadRequestException('Fault description is required');
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.repair.create({ data: { assetId, faultDescription, reportedDate: day(input.reported_date as string) ?? new Date(), vendorId: nullable(input.vendor_id), repairCompany: nullable(input.repair_company), repairCost: new Prisma.Decimal(String(input.repair_cost ?? 0)), completionDate: day(input.completion_date as string), status: (input.status as RepairStatus) ?? 'reported', remarks: nullable(input.remarks), createdById: user.employeeId } });
      await tx.asset.update({ where: { id: assetId }, data: { status: record.status === 'completed' ? 'available' : 'under_repair' } });
      await this.audit.record(tx, user, { action: 'repair_logged', entity: 'repair', entityId: record.id, assetTag: asset.assetTag, newValue: input as Prisma.InputJsonValue });
      return this.snake(record);
    });
  }

  async audits(assetId?: string) {
    const rows = await this.prisma.assetAudit.findMany({ where: assetId ? { assetId } : {}, include: { asset: true, actualLocation: true }, orderBy: { auditDate: 'desc' } });
    return rows.map((row) => ({ ...this.snake(row), asset: { id: row.asset.id, asset_tag: row.asset.assetTag, name: row.asset.name }, actual_location: row.actualLocation && { name: row.actualLocation.name } }));
  }

  async addAudit(assetId: string, input: Record<string, unknown>, user: RequestUser) {
    const asset = await this.prisma.asset.findFirst({ where: { id: assetId, deletedAt: null } });
    if (!asset) throw new NotFoundException('Asset not found');
    return this.prisma.$transaction(async (tx) => {
      const audit = await tx.assetAudit.create({ data: { assetId, auditDate: day(input.audit_date as string) ?? new Date(), result: (input.result as AuditResult) ?? 'found', expectedLocationId: asset.locationId, actualLocationId: nullable(input.actual_location_id) ?? asset.locationId, auditedById: user.employeeId, remarks: nullable(input.remarks) } });
      await this.audit.record(tx, user, { action: 'audited', entity: 'asset_audit', entityId: audit.id, assetTag: asset.assetTag, newValue: input as Prisma.InputJsonValue });
      return this.snake(audit);
    });
  }

  async documents(assetId: string) {
    const rows = await this.prisma.assetDocument.findMany({ where: { assetId }, orderBy: { createdAt: 'desc' } });
    return rows.map((row) => this.snake(row));
  }

  async addDocument(assetId: string, input: Record<string, unknown>, user: RequestUser) {
    const asset = await this.prisma.asset.findFirst({ where: { id: assetId, deletedAt: null } });
    if (!asset) throw new NotFoundException('Asset not found');
    const title = String(input.title ?? '').trim();
    const filePath = String(input.file_path ?? '').trim();
    if (!title || !filePath) throw new BadRequestException('Document title and file path are required');
    return this.prisma.$transaction(async (tx) => {
      const document = await tx.assetDocument.create({ data: { assetId, title, filePath, docType: String(input.doc_type ?? 'other'), fileSize: input.file_size == null ? null : Number(input.file_size), mimeType: nullable(input.mime_type), expiryDate: day(input.expiry_date as string), notes: nullable(input.notes), uploadedById: user.employeeId } });
      await this.audit.record(tx, user, { action: 'document_added', entity: 'asset_document', entityId: document.id, assetTag: asset.assetTag });
      return this.snake(document);
    });
  }

  async activity(limit = 200) {
    const rows = await this.prisma.auditLog.findMany({ take: Math.min(Math.max(limit, 1), 500), orderBy: { createdAt: 'desc' } });
    return rows.map((row) => this.snake(row));
  }

  private asset(row: any) {
    return {
      id: row.id, asset_tag: row.assetTag, name: row.name, category_id: row.categoryId, brand: row.brand, model: row.model,
      serial_number: row.serialNumber, manufacturer: row.manufacturer, barcode: row.barcode, purchase_date: date(row.purchaseDate),
      purchase_cost: decimal(row.purchaseCost), currency: row.currency, supplier_id: row.vendorId, warranty_expiry: date(row.warrantyExpiry),
      department_id: row.departmentId, location_id: row.locationId, custodian_id: row.custodianId, condition: row.condition, status: row.status,
      useful_life_years: row.usefulLifeYears, depreciation_method: row.depreciationMethod, residual_value: decimal(row.residualValue),
      photo_url: row.photoPath, invoice_url: row.invoicePath, notes: row.notes, next_maintenance_date: date(row.nextMaintenanceDate),
      created_at: row.createdAt?.toISOString(), updated_at: row.updatedAt?.toISOString(),
      category: row.category && { id: row.category.id, name: row.category.name, code: row.category.code },
      brand_record: row.brandRecord && { id: row.brandRecord.id, name: row.brandRecord.name, code: row.brandRecord.code },
      department: row.department && { id: row.department.id, name: row.department.name, code: row.department.code },
      location: row.location && { id: row.location.id, name: row.location.name, branch: row.location.branch },
      supplier: row.vendor && { id: row.vendor.id, name: row.vendor.name },
      custodian: row.custodian && { id: row.custodian.id, full_name: row.custodian.fullName, email: row.custodian.user?.email ?? '' },
    };
  }

  private snake(row: any): any {
    const keyMap: Record<string, string> = {
      id: 'id',
      assetId: 'asset_id', employeeId: 'employee_id', departmentId: 'department_id', assignedDate: 'assigned_date', expectedReturnDate: 'expected_return_date',
      returnedDate: 'returned_date', returnedById: 'returned_by_id', acceptanceStatus: 'acceptance_status', acceptedAt: 'accepted_at', acceptedById: 'accepted_by_id', approvedById: 'approved_by', createdById: 'created_by', createdAt: 'created_at', updatedAt: 'updated_at',
      isActive: 'is_active', fromEmployeeId: 'from_employee_id', toEmployeeId: 'to_employee_id', fromDepartmentId: 'from_department_id', toDepartmentId: 'to_department_id',
      fromLocationId: 'from_location_id', toLocationId: 'to_location_id', movementDate: 'movement_date', maintenanceType: 'maintenance_type', vendorName: 'vendor',
      serviceDate: 'service_date', nextMaintenanceDate: 'next_maintenance_date', faultDescription: 'fault_description', reportedDate: 'reported_date', repairCompany: 'repair_company',
      repairCost: 'repair_cost', completionDate: 'completion_date', auditDate: 'audit_date', expectedLocationId: 'expected_location_id', actualLocationId: 'actual_location_id',
      auditedById: 'audited_by', docType: 'doc_type', filePath: 'file_path', fileSize: 'file_size', mimeType: 'mime_type', expiryDate: 'expiry_date',
      uploadedById: 'uploaded_by', userId: 'user_id', isRead: 'is_read', entityId: 'entity_id', assetTag: 'asset_tag', userName: 'user_name', oldValue: 'old_value', newValue: 'new_value', ipAddress: 'ip_address',
    };
    return Object.fromEntries(Object.entries(row).map(([key, value]) => [keyMap[key] ?? key, value instanceof Date ? (key.includes('At') ? value.toISOString() : date(value)) : decimal(value)]));
  }
}
