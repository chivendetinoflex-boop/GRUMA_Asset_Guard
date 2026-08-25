import { describe, expect, it } from 'vitest';
import { AuthService } from '../src/auth.service';

describe('default admin bootstrap', () => {
  it('exposes the GRUMA admin credentials from the README as the initial system administrator', () => {
    const bootstrap = AuthService.getDefaultAdminBootstrap();

    expect(bootstrap.email).toBe('superuser@gruma.co.zw');
    expect(bootstrap.password).toBe('GrumaAdmin123!');
    expect(bootstrap.role).toBe('system_admin');
  });
});
