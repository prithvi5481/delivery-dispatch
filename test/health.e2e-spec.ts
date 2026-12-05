import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { HealthController } from '../src/health/health.controller.js';
import { HealthService } from '../src/health/health.service.js';

// These tests check the HTTP layer (routes and status codes) without a real database.
// Tests against real PostgreSQL arrive in Milestone 1.
async function createApp(databaseReachable: boolean): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [HealthController],
    providers: [
      { provide: HealthService, useValue: { isDatabaseReachable: async () => databaseReachable } },
    ],
  }).compile();

  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

describe('Health endpoints (HTTP)', () => {
  let app: INestApplication;

  afterEach(async () => {
    await app.close();
  });

  it('GET /health/live returns 200', async () => {
    app = await createApp(true);
    await request(app.getHttpServer()).get('/health/live').expect(200, { status: 'ok' });
  });

  it('GET /health/ready returns 200 when the database is reachable', async () => {
    app = await createApp(true);
    await request(app.getHttpServer())
      .get('/health/ready')
      .expect(200, { status: 'ok', checks: { database: 'up' } });
  });

  it('GET /health/ready returns 503 when the database is down, while live stays 200', async () => {
    app = await createApp(false);
    await request(app.getHttpServer())
      .get('/health/ready')
      .expect(503, { status: 'unavailable', checks: { database: 'down' } });
    await request(app.getHttpServer()).get('/health/live').expect(200);
  });
});
