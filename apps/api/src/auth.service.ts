import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AppRole } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from './prisma/prisma.service';

type Credentials = { email: string; password: string; fullName?: string; employeeNo?: string; role?: AppRole; positionId?: string; departmentId?: string; locationId?: string; phone?: string; notes?: string };

@Injectable()
export class AuthService {
  static getDefaultAdminBootstrap() {
    return {
      email: 'superuser@gruma.co.zw',
      password: 'GrumaAdmin123!',
      role: AppRole.system_admin,
      fullName: 'System Administrator',
      employeeNo: 'SA001',
    } as const;
  }

  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService, private readonly config: ConfigService) {}

  async login(input: Pick<Credentials, 'email' | 'password'>) {
    const email = input.email.trim().toLowerCase();
    const defaultAdmin = AuthService.getDefaultAdminBootstrap();

    let user = await this.prisma.user.findFirst({ where: { email, isActive: true, deletedAt: null } });

    if (!user && email === defaultAdmin.email && input.password === defaultAdmin.password) {
      await this.ensureDefaultAdminUser();
      user = await this.prisma.user.findFirst({ where: { email, isActive: true, deletedAt: null } });
    }

    if (!user || !(await argon2.verify(user.passwordHash, input.password))) throw new UnauthorizedException('Invalid email or password');
    return this.createSession(user.id);
  }

  async refresh(userId: string, token: string) {
    const user = await this.prisma.user.findFirst({ where: { id: userId, isActive: true, deletedAt: null } });
    if (!user?.refreshTokenHash || !(await argon2.verify(user.refreshTokenHash, token))) throw new UnauthorizedException('Session has expired');
    return this.createSession(user.id);
  }

  async logout(userId: string) {
    await this.prisma.user.update({ where: { id: userId }, data: { refreshTokenHash: null } });
  }

  async createUser(input: Credentials) {
    const email = String(input.email ?? '').trim().toLowerCase();
    const password = String(input.password ?? '');
    const fullName = String(input.fullName ?? '').trim();
    const role = (input.role && Object.values(AppRole).includes(input.role as AppRole) ? input.role : AppRole.employee) as AppRole;

    if (!email) throw new BadRequestException('Email is required');
    if (!fullName) throw new BadRequestException('Full name is required');
    if (password.length < 8) throw new BadRequestException('Password must be at least 8 characters');

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { email } });
      if (existing) throw new ConflictException('A user with this email already exists');

      const roleRecord = await tx.role.findUnique({ where: { code: role } });
      if (!roleRecord) throw new BadRequestException(`Role is not configured: ${role}`);

      const user = await tx.user.create({
        data: {
          email,
          passwordHash: await argon2.hash(password),
          employee: {
            create: {
              fullName,
              employeeNo: input.employeeNo ? String(input.employeeNo).trim() || null : null,
              phone: input.phone ? String(input.phone).trim() || null : null,
              notes: input.notes ? String(input.notes).trim() || null : null,
              positionId: input.positionId ? String(input.positionId) : null,
              departmentId: input.departmentId ? String(input.departmentId) : null,
              locationId: input.locationId ? String(input.locationId) : null,
            },
          },
        },
        include: { employee: true },
      });

      await tx.userRole.create({ data: { userId: user.id, roleId: roleRecord.id } });
      return {
        id: user.id,
        email: user.email,
        full_name: user.employee?.fullName ?? fullName,
        role: roleRecord.code,
      };
    });
  }

  async resetPassword(userId: string, password: string) {
    if (password.length < 8) throw new BadRequestException('Password must be at least 8 characters');
    const user = await this.prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
    if (!user) throw new UnauthorizedException('User account not found');
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await argon2.hash(password), refreshTokenHash: null },
    });
    return { id: user.id, email: user.email, password_reset: true };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { employee: { include: { department: true } }, roles: { include: { role: true } } },
    });
    return this.serializeIdentity(user);
  }

  async ensureDefaultAdminUser() {
    const defaultAdmin = AuthService.getDefaultAdminBootstrap();
    const existing = await this.prisma.user.findUnique({ where: { email: defaultAdmin.email } });
    if (existing) return existing;

    const userCount = await this.prisma.user.count();
    const roleCount = await this.prisma.userRole.count();
    const assignedRole = userCount === 0 || roleCount === 0 ? defaultAdmin.role : AppRole.employee;
    const passwordHash = await argon2.hash(defaultAdmin.password);

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: defaultAdmin.email,
          passwordHash,
          employee: { create: { fullName: defaultAdmin.fullName, employeeNo: defaultAdmin.employeeNo } },
        },
        include: { employee: true },
      });
      const role = await tx.role.findUniqueOrThrow({ where: { code: assignedRole } });
      await tx.userRole.create({ data: { userId: user.id, roleId: role.id } });
      return user;
    });

    return created;
  }

  async createSession(userId: string) {
    const payload: any = { sub: userId };
    const accessTtl = this.config.get<string>('JWT_ACCESS_TTL') || '15m';
    const refreshTtl = this.config.get<string>('JWT_REFRESH_TTL') || '7d';
    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, { expiresIn: accessTtl } as any),
      this.jwt.signAsync({ ...payload, type: 'refresh' }, { expiresIn: refreshTtl } as any),
    ]);
    await this.prisma.user.update({ where: { id: userId }, data: { refreshTokenHash: await argon2.hash(refreshToken) } });
    return { identity: await this.me(userId), accessToken, refreshToken };
  }

  async readRefreshToken(token: string) {
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; type?: string }>(token);
      if (payload.type !== 'refresh') throw new UnauthorizedException('Invalid refresh token');
      return payload.sub;
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  private serializeIdentity(user: Awaited<ReturnType<PrismaService['user']['findUniqueOrThrow']>> & { employee?: any; roles?: any[] }) {
    const employee = user.employee;
    return {
      user: { id: user.id, email: user.email },
      profile: employee
        ? {
            id: employee.id,
            full_name: employee.fullName,
            email: user.email,
            employee_no: employee.employeeNo,
            job_title: employee.jobTitle,
            phone: employee.phone,
            notes: employee.notes,
            avatar_url: employee.avatarUrl,
            department_id: employee.departmentId,
            is_active: employee.isActive,
            created_at: employee.createdAt.toISOString(),
            updated_at: employee.updatedAt.toISOString(),
          }
        : null,
      roles: (user.roles ?? []).map((entry) => entry.role.code),
    };
  }
}
