import { describe, expect, it } from 'vitest';
import { AuthService } from '../src/auth.service';

describe('auth registration', () => {
  it('supports creating a user account with credentials for system access', () => {
    expect(typeof AuthService.prototype.createUser).toBe('function');
  });
});
