import { defineConfig } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
if (!process.env.DATABASE_URL || new URL(process.env.DATABASE_URL).pathname !== '/at_test')
  throw Error('Use a disposable at_test database');
const baseURL = 'http://127.0.0.1:4117';
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 30000,
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node build',
    url: baseURL + '/health/ready',
    env: {
      HOST: '127.0.0.1',
      PORT: '4117',
      ORIGIN: baseURL,
      KEYCLOAK_ISSUER: 'http://127.0.0.1:4118',
      KEYCLOAK_CLIENT_ID: 'at',
      KEYCLOAK_CLIENT_SECRET: 'test-only',
      SESSION_SECRET: 'test-only-session-secret-123456789',
      QUESTION_EMAIL: 'false',
      DELIVERY_EMAIL: 'false',
      STORAGE_PATH: mkdtempSync(join(tmpdir(), 'at-test-')),
      BODY_SIZE_LIMIT: '6M',
    },
  },
});
