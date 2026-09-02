import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwt: JwtService, private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext) {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()])) return true;
    const request = context.switchToHttp().getRequest<Request & { user?: unknown }>();
    const token = request.cookies?.access_token ?? request.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!token) throw new UnauthorizedException('Authentication required');
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string }>(token);
      const user = await this.prisma.user.findFirst({
        where: { id: payload.sub, isActive: true, deletedAt: null },
        include: { employee: true, roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
      });
      if (!user) throw new UnauthorizedException('Account is inactive');
      const permissions = Array.from(
        new Set(
          user.roles.flatMap((entry) => entry.role.permissions.map((rp) => rp.permission.code)),
        ),
      );
      request.user = {
        id: user.id,
        email: user.email,
        employeeId: user.employee?.id ?? null,
        departmentId: user.employee?.departmentId ?? null,
        locationId: user.employee?.locationId ?? null,
        regionId: user.employee?.regionId ?? null,
        roles: user.roles.map((entry) => entry.role.code),
        permissions,
      };
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('Invalid or expired session');
    }
  }
}
