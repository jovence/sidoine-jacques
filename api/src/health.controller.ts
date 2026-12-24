import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Db } from './db.js';

@Controller('health')
export class HealthController {
  constructor(private readonly db: Db) {}

  /** The program runs. Does not look at the database, so a database pause does not restart it. */
  @Get('live') live() { return { status: 'ok' }; }

  /** The program can answer guests: the database replies and its tables exist. */
  @Get('ready')
  async ready() {
    try { await this.db.query('select 1 from guests limit 1'); } catch { throw new ServiceUnavailableException('database not ready'); }
    return { status: 'ok' };
  }
}
