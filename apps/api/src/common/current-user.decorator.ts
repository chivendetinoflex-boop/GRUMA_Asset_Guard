import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export type RequestUser = { id: string; email: string; roles: string[]; employeeId: string | null };
export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext): RequestUser =>
  context.switchToHttp().getRequest().user,
);
