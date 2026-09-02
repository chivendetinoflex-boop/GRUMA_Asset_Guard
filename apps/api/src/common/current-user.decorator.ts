import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export type RequestUser = {
  id: string;
  email: string;
  roles: string[];
  permissions: string[];
  employeeId: string | null;
  departmentId: string | null;
  locationId: string | null;
  regionId: string | null;
};
export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext): RequestUser =>
  context.switchToHttp().getRequest().user,
);
