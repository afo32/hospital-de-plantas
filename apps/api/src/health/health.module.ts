import { Module } from '@nestjs/common';
import { LegalController } from '../legal/legal.controller.js';
import { AppVersionController, HealthController } from './health.controller.js';

@Module({ controllers: [HealthController, AppVersionController, LegalController] })
export class HealthModule {}
