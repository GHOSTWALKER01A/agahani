import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../core/security/decorators/public.decorator';
import { PrismaService } from '../../core/database/prisma.service';

@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** Liveness probe: confirms the NestJS process is responsive without hitting the database. */
  @Get()
  liveness() {
    return { status: 'ok', time: new Date().toISOString() };
  }

  /** Readiness probe: verifies Postgres connectivity and query latency. */
  @Get('ready')
  async readiness() {
    const started = Date.now();
    await this.prisma.$queryRaw`SELECT 1`;
    return {
      status: 'ok',
      db: 'ok',
      latencyMs: Date.now() - started,
      time: new Date().toISOString(),
    };
  }
}
