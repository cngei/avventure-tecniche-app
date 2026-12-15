import { z } from 'zod';
const endpoint = z.url().refine((s) => {
  const u = new URL(s);
  return (
    (u.protocol === 'https:' ||
      (u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname))) &&
    !u.username &&
    !u.password &&
    !u.search &&
    !u.hash
  );
});
const settings = z
  .object({
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    ORIGIN: endpoint.refine((s) => s === new URL(s).origin),
    KEYCLOAK_ISSUER: endpoint,
    KEYCLOAK_CLIENT_ID: z.string().min(1),
    KEYCLOAK_CLIENT_SECRET: z.string().min(1),
    SESSION_SECRET: z.string().min(32),
    STORAGE_DRIVER: z.literal('local').default('local'),
    STORAGE_PATH: z.string().min(1),
    SMTP_URL: z.url({ protocol: /^smtps?$/ }).optional(),
    SMTP_FROM: z.string().min(1).optional(),
    DELIVERY_EMAIL: z.enum(['true', 'false']).default('false'),
    QUESTION_EMAIL: z.enum(['true', 'false']).default('false'),
  })
  .refine(
    (s) =>
      (s.QUESTION_EMAIL === 'false' && s.DELIVERY_EMAIL === 'false') || !!(s.SMTP_FROM && s.SMTP_URL),
    {
      path: ['SMTP_URL', 'SMTP_FROM'],
    },
  );
export function config() {
  const result = settings.safeParse(process.env);
  if (!result.success)
    throw Error('Invalid configuration: ' + result.error.issues.map((i) => i.path.join('/')).join(', '));
  return result.data;
}
