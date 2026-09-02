import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RequestUser } from './current-user.decorator';
import { REQUIRED_PERMISSIONS_KEY } from './roles.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const required = this.reflector.getAllAndOverride<string[]>(REQUIRED_PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;

    const request = context.switchToHttp().getRequest<{ user?: RequestUser }>();
    const user = request.user;
    if (!user) throw new ForbiddenException('Authentication required');

    const missing = required.filter((permission) => !user.permissions.includes(permission));
    if (missing.length) {
      throw new ForbiddenException(`Missing required permission: ${missing[0]}`);
    }

    return true;
  }
}
