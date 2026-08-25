import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { AppRole, Prisma, RequestPriority, RequestStatus, RequestType } from "@prisma/client";
import { AuditService } from "./audit.service";
import { RequestUser } from "./common/current-user.decorator";
import { PrismaService } from "./prisma/prisma.service";

const adminRoles = ["system_admin", "ict_admin", "SYSTEM_ADMINISTRATOR"];
const superRoles = ["SUPER_USER"];
const repairOversightRoles = [...adminRoles, ...superRoles];
const hasAny = (user: RequestUser, roles: string[]) =>
  roles.some((role) => user.roles.includes(role));
const nullable = (value: unknown) => (value === undefined || value === "" ? null : String(value));
type RequestHistoryRow = Prisma.RequestHistoryGetPayload<{ include: { user: true } }>;
type RequestRow = Prisma.AssetRequestGetPayload<{
  include: {
    originator: { include: { department: true } };
    department: true;
    location: true;
    asset: true;
    assetCategory: true;
    supplier: true;
    brand: true;
  };
}> & { history?: RequestHistoryRow[] };

@Injectable()
export class RequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(input: Record<string, unknown>, user: RequestUser) {
    if (!user.employeeId) throw new BadRequestException("Account has no employee profile");
    const type = input.type as RequestType;
    if (!Object.values(RequestType).includes(type))
      throw new BadRequestException("A valid request type is required");
    const year = new Date().getFullYear();
    const prefix = type === RequestType.REPAIR ? "RR" : "AR";
    return this.prisma.$transaction(async (tx) => {
      const sequence = await tx.requestNumberSequence.upsert({
        where: { requestType_year: { requestType: type, year } },
        create: { id: `${prefix}-${year}`, requestType: type, year, nextValue: 2 },
        update: { nextValue: { increment: 1 } },
      });
      const requestNumber = `${prefix}-${year}-${String(sequence.nextValue - 1).padStart(6, "0")}`;
      const originator = await tx.employee.findFirst({
        where: { id: user.employeeId!, isActive: true, deletedAt: null },
      });
      if (!originator) throw new BadRequestException("Originator profile is inactive");
      if (type === RequestType.REPAIR && !input.asset_id)
        throw new BadRequestException("Repair requests require an asset");
      const problemDescription = nullable(input.problem_description);
      if (type === RequestType.REPAIR && !problemDescription)
        throw new BadRequestException("Repair requests require a problem description");
      const request = await tx.assetRequest.create({
        data: {
          requestNumber,
          type,
          priority: (input.priority as RequestPriority) ?? RequestPriority.MEDIUM,
          originatorId: originator.id,
          departmentId: nullable(input.department_id) ?? originator.departmentId,
          locationId: nullable(input.location_id),
          assetId: nullable(input.asset_id),
          assetTag: nullable(input.asset_tag),
          assetCategoryId: nullable(input.asset_category_id),
          supplierId: nullable(input.supplier_id),
          brandId: nullable(input.brand_id),
          requestedAsset: nullable(input.requested_asset),
          quantity: Math.max(1, Number(input.quantity ?? 1)),
          problemDescription,
          reason: nullable(input.reason),
          businessJustification: nullable(input.business_justification),
          estimatedCost:
            input.estimated_cost == null || input.estimated_cost === ""
              ? null
              : new Prisma.Decimal(String(input.estimated_cost)),
          comments: nullable(input.comments),
        },
      });
      if (type === RequestType.REPAIR) {
        await tx.repair.create({
          data: {
            assetId: request.assetId!,
            faultDescription: problemDescription!,
            reportedDate: request.submittedAt,
            status: "reported",
            createdById: originator.id,
          },
        });
        await tx.asset.update({
          where: { id: request.assetId! },
          data: { status: "under_repair" },
        });
      }
      await this.history(tx, request.id, user, "created", null, request.status, undefined);
      await this.audit.record(tx, user, {
        action: "request_submitted",
        entity: "asset_request",
        entityId: request.id,
        newValue: { request_number: request.requestNumber, type: request.type },
      });
      if (request.type === RequestType.REPAIR) {
        await this.notifyRoles(
          tx,
          repairOversightRoles,
          "Repair request submitted",
          `${request.requestNumber} requires repair review and assignment.`,
          request.assetId,
          "repair",
        );
      }
      return this.detail(request.id, tx);
    });
  }

  async list(user: RequestUser, status?: RequestStatus, type?: RequestType) {
    const where = {
      ...(status ? { status } : {}),
      ...(type ? { type } : {}),
      ...(!hasAny(user, adminRoles)
        ? hasAny(user, superRoles)
          ? { OR: [{ type: RequestType.REPAIR }, { originatorId: user.employeeId ?? "__none__" }] }
          : { originatorId: user.employeeId ?? "__none__" }
        : {}),
    };
    const rows = await this.prisma.assetRequest.findMany({
      where,
      include: this.include(),
      orderBy: { updatedAt: "desc" },
    });
    return rows.map((row) => this.serialize(row));
  }

  async get(id: string, user: RequestUser) {
    const row = await this.prisma.assetRequest.findUnique({
      where: { id },
      include: {
        ...this.include(),
        history: { orderBy: { createdAt: "asc" }, include: { user: true } },
      },
    });
    if (!row) throw new NotFoundException("Request not found");
    this.assertVisible(row.originatorId, row.type, user);
    return this.serialize(row);
  }

  async transition(id: string, action: string, comment: string | undefined, user: RequestUser) {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.assetRequest.findUnique({ where: { id } });
      if (!request) throw new NotFoundException("Request not found");
      this.assertVisible(request.originatorId, request.type, user);
      let newStatus: RequestStatus;
      if (action === "resubmit") {
        if (
          request.originatorId !== user.employeeId ||
          request.status !== RequestStatus.RETURNED_TO_ORIGINATOR
        )
          throw new ForbiddenException("Only the originator can resubmit a returned request");
        newStatus = RequestStatus.SUBMITTED;
      } else if (action === "admin-review") {
        this.requireAdmin(user);
        this.requireNotOwner(request.originatorId, user);
        this.requireStatus(request.status, [RequestStatus.SUBMITTED]);
        newStatus = RequestStatus.UNDER_ADMIN_REVIEW;
      } else if (action === "admin-approve") {
        this.requireAdmin(user);
        this.requireNotOwner(request.originatorId, user);
        this.requireStatus(request.status, [RequestStatus.UNDER_ADMIN_REVIEW]);
        newStatus = RequestStatus.ADMIN_APPROVED;
      } else if (action === "admin-reject") {
        this.requireAdmin(user);
        this.requireNotOwner(request.originatorId, user);
        this.requireStatus(request.status, [RequestStatus.UNDER_ADMIN_REVIEW]);
        newStatus = RequestStatus.ADMIN_REJECTED;
      } else if (action === "return-originator") {
        this.requireAdmin(user);
        this.requireNotOwner(request.originatorId, user);
        this.requireStatus(request.status, [RequestStatus.UNDER_ADMIN_REVIEW]);
        newStatus = RequestStatus.RETURNED_TO_ORIGINATOR;
      } else if (action === "final-submit") {
        this.requireAdmin(user);
        this.requireNotOwner(request.originatorId, user);
        this.requireStatus(request.status, [RequestStatus.ADMIN_APPROVED, RequestStatus.RETURNED_TO_ADMIN]);
        newStatus = RequestStatus.PENDING_FINAL_APPROVAL;
      } else if (action === "final-approve") {
        this.requireSuper(user);
        this.requireStatus(request.status, [RequestStatus.PENDING_FINAL_APPROVAL]);
        newStatus = RequestStatus.APPROVED;
      } else if (action === "final-reject") {
        this.requireSuper(user);
        this.requireStatus(request.status, [RequestStatus.PENDING_FINAL_APPROVAL]);
        newStatus = RequestStatus.REJECTED;
      } else if (action === "return-admin") {
        this.requireSuper(user);
        this.requireStatus(request.status, [RequestStatus.PENDING_FINAL_APPROVAL]);
        newStatus = RequestStatus.RETURNED_TO_ADMIN;
      } else {
        throw new BadRequestException("Unsupported workflow action");
      }
      const updated = await tx.assetRequest.update({
        where: { id },
        data: {
          status: request.type === RequestType.REPAIR && action === "final-approve"
            ? RequestStatus.COMPLETED
            : newStatus,
          comments: comment ?? request.comments,
        },
      });
      const recordedStatus = request.type === RequestType.REPAIR && action === "final-approve"
        ? RequestStatus.COMPLETED
        : newStatus;
      await this.history(tx, id, user, action, request.status, recordedStatus, comment);
      await this.audit.record(tx, user, {
        action: `request_${action}`,
        entity: "asset_request",
        entityId: id,
        newValue: { status: recordedStatus, comment: comment ?? null },
      });
      await tx.notification.deleteMany({
        where: {
          kind: "approval",
          body: { contains: request.requestNumber },
        },
      });
      if (newStatus === RequestStatus.UNDER_ADMIN_REVIEW) {
        await this.notifyRoles(tx, adminRoles, "Request pending admin review", `${request.requestNumber} requires assistance approval.`, request.assetId);
      }
      if (newStatus === RequestStatus.PENDING_FINAL_APPROVAL) {
        await this.notifyRoles(tx, superRoles, "Request pending final approval", `${request.requestNumber} requires final assistance approval.`, request.assetId);
      }
      if (request.type === RequestType.REPAIR && action === "final-approve") {
        await this.returnRepairAsset(
          tx,
          request.assetId,
          request.originatorId,
          user,
          request.requestNumber,
          request.problemDescription,
        );
      }
      return this.detail(id, tx);
    });
  }

  private async returnRepairAsset(
    tx: Prisma.TransactionClient,
    assetId: string | null,
    originatorId: string,
    user: RequestUser,
    requestNumber: string,
    problemDescription: string | null,
  ) {
    if (!assetId) throw new BadRequestException("Repair request has no linked asset");
    const originator = await tx.employee.findUnique({ where: { id: originatorId }, include: { user: true } });
    const asset = await tx.asset.findUnique({ where: { id: assetId } });
    if (!originator || !asset) throw new NotFoundException("Repair asset or originator not found");
    const activeAssignment = await tx.assetAssignment.findFirst({
      where: { assetId, employeeId: originatorId, returnedDate: null, isActive: true },
    });
    if (!activeAssignment) {
      await tx.assetAssignment.updateMany({
        where: { assetId, returnedDate: null, isActive: true },
        data: { returnedDate: new Date(), isActive: false, activeAssetId: null, returnedById: user.employeeId },
      });
      await tx.assetAssignment.create({
        data: {
          assetId,
          employeeId: originatorId,
          departmentId: originator.departmentId,
          acceptanceStatus: "ACCEPTED",
          acceptedAt: new Date(),
          acceptedById: originatorId,
          activeAssetId: assetId,
          isActive: true,
          createdById: user.employeeId,
          notes: `Returned after repair request ${requestNumber}`,
        },
      });
    }
    if (problemDescription) {
      await tx.repair.updateMany({
        where: { assetId, faultDescription: problemDescription, status: { not: "completed" } },
        data: { status: "completed", completionDate: new Date(), remarks: `Completed for repair request ${requestNumber}` },
      });
    }
    await tx.asset.update({ where: { id: assetId }, data: { custodianId: originatorId, status: "assigned" } });
    if (originator.user?.id) {
      await tx.notification.create({
        data: {
          userId: originator.user.id,
          title: "Repair completed - asset returned",
          body: `${requestNumber} is complete. ${asset.assetTag} has been returned to your custody.`,
          kind: "repair",
          assetId,
        },
      });
    }
  }

  private async notifyRoles(
    tx: Prisma.TransactionClient,
    roles: string[],
    title: string,
    body: string,
    assetId: string | null,
    kind = "approval",
  ) {
    const recipients = await tx.userRole.findMany({
      where: {
        role: { code: { in: roles as AppRole[] } },
        user: { isActive: true, deletedAt: null },
      },
      select: { userId: true },
    });
    if (recipients.length === 0) return;
    await tx.notification.createMany({
      data: recipients.map(({ userId }) => ({ userId, title, body, kind, assetId })),
    });
  }

  private include() {
    return {
      originator: { include: { department: true } },
      department: true,
      location: true,
      asset: true,
      assetCategory: true,
      supplier: true,
      brand: true,
    } as const;
  }

  private detail(id: string, db: Prisma.TransactionClient | PrismaService) {
    return db.assetRequest
      .findUniqueOrThrow({
        where: { id },
        include: {
          ...this.include(),
          history: { orderBy: { createdAt: "asc" }, include: { user: true } },
        },
      })
      .then((row) => this.serialize(row));
  }

  private serialize(row: RequestRow) {
    return {
      ...row,
      request_number: row.requestNumber,
      request_type: row.type,
      previous_status: undefined,
      originator: row.originator && {
        id: row.originator.id,
        full_name: row.originator.fullName,
        department: row.originator.department?.name ?? null,
      },
      asset_tag: row.assetTag,
      problem_description: row.problemDescription,
      requested_asset: row.requestedAsset,
      business_justification: row.businessJustification,
      comments: row.comments,
      submitted_at: row.submittedAt.toISOString(),
      updated_at: row.updatedAt.toISOString(),
      history: row.history?.map((entry) => ({
        id: entry.id,
        action: entry.action,
        role: entry.role,
        previous_status: entry.previousStatus,
        new_status: entry.newStatus,
        comment: entry.comment,
        user: entry.user?.fullName,
        created_at: entry.createdAt.toISOString(),
      })),
    };
  }

  private async history(
    tx: Prisma.TransactionClient,
    requestId: string,
    user: RequestUser,
    action: string,
    previousStatus: RequestStatus | null,
    newStatus: RequestStatus,
    comment?: string,
  ) {
    await tx.requestHistory.create({
      data: {
        requestId,
        userId: user.employeeId!,
        role: user.roles[0] ?? "unknown",
        action,
        previousStatus,
        newStatus,
        comment: comment ?? null,
      },
    });
  }

  private assertVisible(originatorId: string, type: RequestType, user: RequestUser) {
    if (
      originatorId !== user.employeeId &&
      !hasAny(user, adminRoles) &&
      !(type === RequestType.REPAIR && hasAny(user, repairOversightRoles))
    )
      throw new ForbiddenException("Request access is restricted");
  }
  private requireAdmin(user: RequestUser) {
    if (!hasAny(user, adminRoles)) throw new ForbiddenException("Admin approval is required");
  }
  private requireSuper(user: RequestUser) {
    if (!hasAny(user, superRoles)) throw new ForbiddenException("Super User approval is required");
  }
  private requireNotOwner(originatorId: string, user: RequestUser) {
    if (originatorId === user.employeeId && !hasAny(user, adminRoles))
      throw new ForbiddenException("Originators cannot approve their own requests");
  }
  private requireStatus(actual: RequestStatus, allowed: RequestStatus[]) {
    if (!allowed.includes(actual))
      throw new BadRequestException(`Request is not eligible from status ${actual}`);
  }
}
