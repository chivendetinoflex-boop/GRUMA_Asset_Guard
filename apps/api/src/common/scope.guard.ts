import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RequestUser } from './current-user.decorator';
import { REQUIRED_SCOPES_KEY, ScopeType } from './scope.decorator';

@Injectable()
export class ScopeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const scopes = this.reflector.getAllAndOverride<ScopeType[]>(REQUIRED_SCOPES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!scopes?.length) return true;

    const request = context.switchToHttp().getRequest<{ user?: RequestUser }>();
    const user = request.user;
    if (!user) throw new ForbiddenException('Authentication required');

    const hasScope = (scope: ScopeType) => {
      if (scope === 'department') return Boolean(user.departmentId);
      if (scope === 'location') return Boolean(user.locationId);
      if (scope === 'region') return Boolean(user.regionId);
      return false;
    };

    const missing = scopes.filter((scope) => !hasScope(scope));
    if (missing.length) {
      throw new ForbiddenException(`Missing scope data for: ${missing.join(', ')}`);
    }

    return true;
  }
}