import { SetMetadata } from '@nestjs/common';

export const REQUIRED_SCOPES_KEY = 'required_scopes';
export type ScopeType = 'department' | 'location' | 'region';

export const RequireScope = (...scopes: ScopeType[]) => SetMetadata(REQUIRED_SCOPES_KEY, scopes);