import { expect, test } from 'vitest';
import { isKeycloakAdmin } from '../src/lib/server/auth';

const issuer = 'https://test.invalid';
const role = 'ADMIN_AT27';
const valid = {
  active: true,
  iss: issuer,
  client_id: 'at',
  sub: 'person',
  realm_access: { roles: ['other', role] },
};
const check = (token: Record<string, unknown>) => isKeycloakAdmin(token, issuer, 'person', 'at');

test('only the exact realm role grants admin access', () => {
  expect(check(valid)).toBe(true);
  for (const roles of [undefined, null, role, ['admin_at27'], ['ADMIN_AT270'], [role, 1]]) {
    expect(check({ ...valid, realm_access: { roles } })).toBe(false);
  }
  expect(check({ ...valid, realm_access: undefined, resource_access: { at: { roles: [role] } } })).toBe(
    false,
  );
});

test('introspection must match the verified identity and client', () => {
  for (const change of [
    { active: false },
    { iss: 'https://other.invalid' },
    { sub: 'other' },
    { client_id: 'another' },
  ]) {
    expect(() => check({ ...valid, ...change })).toThrow(expect.objectContaining({ status: 401 }));
  }
});
