import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { AppRole, AssetStatus, RequestStatus, RequestType } from "@prisma/client";
import { AssetsService } from "./assets.service";
import { CurrentUser, RequestUser } from "./common/current-user.decorator";
import { Roles } from "./common/roles.decorator";
import { RequireScope } from "./common/scope.decorator";
import { ReferenceService } from "./reference.service";
import { RequestsService } from "./requests.service";
import { Permissions } from "./common/roles.decorator";
import { AuthService } from "./auth.service";

const managers = [AppRole.system_admin, AppRole.ict_admin, AppRole.finance_officer, AppRole.SUPER_USER, AppRole.SYSTEM_ADMINISTRATOR];

@Controller()
export class ApiController {
  constructor(
    private readonly auth: AuthService,
    private readonly assets: AssetsService,
    private readonly reference: ReferenceService,
    private readonly requests: RequestsService,
  ) {}

  @Post("requests") createRequest(
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.create(body, user);
  }
  @Get("requests") listRequests(
    @CurrentUser() user: RequestUser,
    @Query("status") status?: RequestStatus,
    @Query("type") type?: RequestType,
  ) {
    return this.requests.list(user, status, type);
  }
  @Get("requests/:id") request(@Param("id") id: string, @CurrentUser() user: RequestUser) {
    return this.requests.get(id, user);
  }
  @Post("requests/:id/:action") transitionRequest(
    @Param("id") id: string,
    @Param("action") action: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.transition(
      id,
      action,
      body.comment ? String(body.comment) : undefined,
      user,
    );
  }

  @Get("assets")
  assetsList(
    @Query("status") status?: AssetStatus,
    @Query("departmentId") departmentId?: string,
    @Query("locationId") locationId?: string,
    @Query("search") search?: string,
    @CurrentUser() user?: RequestUser,
  ) {
    return this.assets.assets({ status, departmentId, locationId, search, user });
  }

  @Get("assets/:id") asset(@Param("id") id: string, @CurrentUser() user: RequestUser) {
    return this.assets.assetById(id, user);
  }

  @Roles(...managers)
  @Post("assets")
  createAsset(@Body() body: Record<string, unknown>, @CurrentUser() user: RequestUser) {
    return this.assets.create(body, user);
  }

  @Roles(...managers)
  @Patch("assets/:id")
  updateAsset(
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.assets.update(id, body, user);
  }

  @Roles(AppRole.system_admin, AppRole.ict_admin)
  @Delete("assets/:id")
  @HttpCode(204)
  deleteAsset(@Param("id") id: string, @CurrentUser() user: RequestUser) {
    return this.assets.retire(id, user);
  }

  @Get("assignments") assignments(@Query("assetId") assetId?: string, @CurrentUser() user?: RequestUser) {
    return this.assets.assignments(assetId, user);
  }
  @Post("assignments/:id/accept") acceptAssignment(
    @Param("id") id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.assets.acceptAssignment(id, user);
  }
  @Post("assignments/:id/reject") rejectAssignment(
    @Param("id") id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.assets.rejectAssignment(id, user);
  }
  @Roles(...managers)
  @Post("assets/:id/assignments")
  assign(
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.assets.assign(id, body, user);
  }
  @Roles(...managers)
  @Post("assets/:id/return")
  @HttpCode(204)
  returnAsset(@Param("id") id: string, @CurrentUser() user: RequestUser) {
    return this.assets.returnAsset(id, user);
  }

  @Get("transfers") movements(@Query("assetId") assetId?: string, @CurrentUser() user?: RequestUser) {
    return this.assets.movements(assetId, user);
  }
  @Roles(...managers)
  @Post("assets/:id/transfers")
  move(
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.assets.move(id, body, user);
  }

  @Get("maintenance-records") maintenance(@Query("assetId") assetId?: string, @CurrentUser() user?: RequestUser) {
    return this.assets.maintenance(assetId, user);
  }
  @Roles(...managers)
  @Post("assets/:id/maintenance-records")
  addMaintenance(
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.assets.addMaintenance(id, body, user);
  }

  @Get("repairs") repairs(@Query("assetId") assetId?: string, @CurrentUser() user?: RequestUser) {
    return this.assets.repairs(assetId, user);
  }
  @Roles(...managers)
  @Post("assets/:id/repairs")
  addRepair(
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.assets.addRepair(id, body, user);
  }

  @Get("asset-audits") audits(@Query("assetId") assetId?: string, @CurrentUser() user?: RequestUser) {
    return this.assets.audits(assetId, user);
  }
  @Roles(...managers, AppRole.auditor)
  @Post("assets/:id/audits")
  addAudit(
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.assets.addAudit(id, body, user);
  }

  @Get("assets/:id/documents") documents(@Param("id") id: string) {
    return this.assets.documents(id);
  }
  @Roles(...managers)
  @Post("assets/:id/documents")
  addDocument(
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.assets.addDocument(id, body, user);
  }

  @Get("audit-logs") activity(
    @Query("limit", new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.assets.activity(limit);
  }

  @Roles(AppRole.system_admin, AppRole.ict_admin, AppRole.SUPER_USER, AppRole.SYSTEM_ADMINISTRATOR)
  @Permissions("department.view")
  @Get("reference/departments")
  departments() {
    return this.reference.departments();
  }
  @Roles(AppRole.system_admin, AppRole.ict_admin)
  @Post("reference/departments")
  createDepartment(@Body() body: Record<string, unknown>, @CurrentUser() user: RequestUser) {
    return this.reference.createDepartment(body, user);
  }
  @Get("reference/locations") locations() {
    return this.reference.locations();
  }
  @Roles(AppRole.system_admin, AppRole.ict_admin)
  @Post("reference/locations")
  createLocation(@Body() body: Record<string, unknown>, @CurrentUser() user: RequestUser) {
    return this.reference.createLocation(body, user);
  }
  @Get("reference/asset-categories") categories() {
    return this.reference.categories();
  }
  @Roles(AppRole.system_admin, AppRole.ict_admin)
  @Post("reference/asset-categories")
  createCategory(@Body() body: Record<string, unknown>, @CurrentUser() user: RequestUser) {
    return this.reference.createCategory(body, user);
  }
  @Get("reference/vendors") suppliers(
    @Query("search") search?: string,
    @Query("active") active?: string,
  ) {
    return this.reference.suppliers(search, active === undefined ? undefined : active === "true");
  }
  @Roles(AppRole.system_admin, AppRole.ict_admin)
  @Post("reference/vendors")
  createSupplier(@Body() body: Record<string, unknown>, @CurrentUser() user: RequestUser) {
    return this.reference.createSupplier(body, user);
  }
  @Roles(AppRole.system_admin, AppRole.ict_admin)
  @Patch("reference/vendors/:id")
  updateSupplier(
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reference.updateSupplier(id, body, user);
  }
  @Get("reference/brands") brands(
    @Query("search") search?: string,
    @Query("active") active?: string,
  ) {
    return this.reference.brands(search, active === undefined ? undefined : active === "true");
  }
  @Roles(AppRole.system_admin, AppRole.ict_admin)
  @Post("reference/brands")
  createBrand(@Body() body: Record<string, unknown>, @CurrentUser() user: RequestUser) {
    return this.reference.createBrand(body, user);
  }
  @Roles(AppRole.system_admin, AppRole.ict_admin)
  @Patch("reference/brands/:id")
  updateBrand(
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reference.updateBrand(id, body, user);
  }

  // Organizational Hierarchy
  @Get("reference/regions") regions() {
    return this.reference.regions();
  }
  @Get("reference/areas") areas(@Query("regionId") regionId?: string) {
    return this.reference.areas(regionId);
  }
  @Get("reference/positions") positions() {
    return this.reference.positions();
  }
  @Get("organization/hierarchy") hierarchy() {
    return this.reference.organizationHierarchy();
  }

  @Roles(AppRole.system_admin)
  @Post("reference/regions")
  createRegion(@Body() body: Record<string, unknown>, @CurrentUser() user: RequestUser) {
    return this.reference.createRegion(body, user);
  }
  @Roles(AppRole.system_admin)
  @Patch("reference/regions/:id")
  updateRegion(
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reference.updateRegion(id, body, user);
  }

  @Roles(AppRole.system_admin)
  @Post("reference/areas")
  createArea(@Body() body: Record<string, unknown>, @CurrentUser() user: RequestUser) {
    return this.reference.createArea(body, user);
  }
  @Roles(AppRole.system_admin)
  @Patch("reference/areas/:id")
  updateArea(
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reference.updateArea(id, body, user);
  }

  @Roles(AppRole.system_admin)
  @Post("reference/positions")
  createPosition(@Body() body: Record<string, unknown>, @CurrentUser() user: RequestUser) {
    return this.reference.createPosition(body, user);
  }
  @Roles(AppRole.system_admin)
  @Patch("reference/positions/:id")
  updatePosition(
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reference.updatePosition(id, body, user);
  }

  @Get("employees") people() {
    return this.reference.people();
  }

  @Roles(AppRole.system_admin, AppRole.ict_admin, AppRole.SUPER_USER, AppRole.SYSTEM_ADMINISTRATOR)
  @RequireScope("department")
  @Get("users")
  users() {
    return this.reference.people();
  }
  @Roles(AppRole.system_admin, AppRole.ict_admin, AppRole.SUPER_USER, AppRole.SYSTEM_ADMINISTRATOR)
  @RequireScope("department")
  @Get("roles/assignments")
  roles() {
    return this.reference.roleAssignments();
  }
  @Roles(AppRole.system_admin, AppRole.SUPER_USER, AppRole.SYSTEM_ADMINISTRATOR)
  @Get("roles")
  listRoles() {
    return this.reference.roles();
  }
  @Roles(AppRole.system_admin, AppRole.SUPER_USER, AppRole.SYSTEM_ADMINISTRATOR)
  @Post("roles")
  createRole(@Body() body: Record<string, unknown>, @CurrentUser() user: RequestUser) {
    return this.reference.createRole(body, user);
  }
  @Roles(AppRole.system_admin, AppRole.SUPER_USER, AppRole.SYSTEM_ADMINISTRATOR)
  @Patch("roles/:code")
  updateRole(@Param("code") code: string, @Body() body: Record<string, unknown>, @CurrentUser() user: RequestUser) {
    return this.reference.updateRole(code, body, user);
  }
  @Roles(AppRole.system_admin, AppRole.SUPER_USER, AppRole.SYSTEM_ADMINISTRATOR)
  @Get("roles/permissions")
  permissions() {
    return this.reference.rolePermissions();
  }
  @Roles(AppRole.system_admin, AppRole.SUPER_USER, AppRole.SYSTEM_ADMINISTRATOR)
  @Patch("roles/:code/permissions")
  setRolePermissions(@Param("code") code: string, @Body("permissions") permissions: string[], @CurrentUser() user: RequestUser) {
    return this.reference.setRolePermissions(code as AppRole, permissions, user);
  }
  @Roles(AppRole.system_admin, AppRole.SUPER_USER, AppRole.SYSTEM_ADMINISTRATOR)
  @Permissions("user.reset_password")
  @Patch("users/:id/password")
  resetUserPassword(
    @Param("id") id: string,
    @Body("password") password: string,
  ) {
    return this.auth.resetPassword(id, String(password ?? ""));
  }
  @Roles(AppRole.system_admin, AppRole.SUPER_USER, AppRole.SYSTEM_ADMINISTRATOR)
  @Patch("users/:id/role")
  setRole(@Param("id") id: string, @Body("role") role: AppRole, @CurrentUser() user: RequestUser) {
    return this.reference.setRole(id, role, user);
  }
  @Roles(AppRole.system_admin)
  @Patch("employees/:id")
  updateEmployee(
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reference.updateEmployee(id, body, user);
  }

  @Patch("me") updateProfile(
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reference.updateMyProfile(user, body);
  }
  @Get("settings") settings() {
    return this.reference.settings();
  }
  @Get("notifications") notifications(@CurrentUser() user: RequestUser) {
    return this.reference.notifications(user);
  }
  @Patch("notifications/read-all") @HttpCode(204) markNotifications(
    @CurrentUser() user: RequestUser,
  ) {
    return this.reference.markNotificationsRead(user);
  }
}
