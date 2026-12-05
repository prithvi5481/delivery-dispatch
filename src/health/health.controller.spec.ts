import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import type { HealthService } from './health.service.js';

function controllerWithDatabase(reachable: boolean) {
  const health = { isDatabaseReachable: async () => reachable } as HealthService;
  return new HealthController(health);
}

describe('HealthController', () => {
  it('reports live without touching the database', () => {
    const health = {
      isDatabaseReachable: () => {
        throw new Error('liveness must not check the database');
      },
    } as unknown as HealthService;

    expect(new HealthController(health).live()).toEqual({ status: 'ok' });
  });

  it('reports ready when the database is reachable', async () => {
    await expect(controllerWithDatabase(true).ready()).resolves.toEqual({
      status: 'ok',
      checks: { database: 'up' },
    });
  });

  it('reports not ready when the database is down', async () => {
    await expect(controllerWithDatabase(false).ready()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
