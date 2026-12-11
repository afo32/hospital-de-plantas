import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AppVersion, HealthResponse } from '@hdp/shared';
import { env } from '../config/env.js';
import { Public } from '../common/public.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Versión publicada de la app (pública: se consulta antes de iniciar sesión). */
@ApiTags('salud')
@Public()
@Controller('app-version')
export class AppVersionController {
  @Get()
  @ApiOkResponse({ description: 'Última versión y versión mínima de la app (versionCode de Android)' })
  version(): AppVersion {
    return {
      latest: env.APP_LATEST_VERSION,
      minimum: env.APP_MIN_VERSION,
      message: env.APP_UPDATE_MESSAGE?.trim() || null,
    };
  }
}

@ApiTags('salud')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOkResponse({ description: 'Estado del API y de la base de datos' })
  async check(): Promise<HealthResponse> {
    const dbUp = await this.prisma.isHealthy();
    return {
      status: dbUp ? 'ok' : 'degraded',
      version: process.env.npm_package_version ?? '0.1.0',
      database: dbUp ? 'up' : 'down',
      time: new Date().toISOString(),
    };
  }
}
