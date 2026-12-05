import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { HealthService } from './health.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /** Is the process running? Deliberately checks nothing else. */
  @Get('live')
  live() {
    return { status: 'ok' };
  }

  /** Can it serve requests? A database outage makes it not ready, but still alive. */
  @Get('ready')
  async ready() {
    const databaseUp = await this.health.isDatabaseReachable();
    if (!databaseUp) {
      throw new ServiceUnavailableException({
        status: 'unavailable',
        checks: { database: 'down' },
      });
    }
    return { status: 'ok', checks: { database: 'up' } };
  }
}
