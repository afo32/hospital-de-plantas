import { tr } from '@hdp/shared';
import { Body, Controller, Get, Headers, HttpCode, Module, Post, UnauthorizedException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import type { BillingStatus } from '@hdp/shared';
import { CurrentUserId } from '../auth/current-user.decorator.js';
import { Public } from '../common/public.decorator.js';
import { UsageService } from '../usage/usage.service.js';
import { BillingService } from './billing.service.js';
import { webhookAuthOk } from './revenuecat.js';

const webhookSchema = z.looseObject({
  event: z.looseObject({
    type: z.string().optional(),
    app_user_id: z.string().nullish(),
    original_app_user_id: z.string().nullish(),
    aliases: z.array(z.string()).nullish(),
  }),
});
type WebhookBody = z.infer<typeof webhookSchema>;

@ApiTags('pagos')
@Controller()
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  /** Premium, paquetes y revisiones gratis que te quedan. */
  @ApiBearerAuth()
  @Get('me/billing')
  status(@CurrentUserId() userId: string): Promise<BillingStatus> {
    return this.billing.status(userId);
  }

  /** Tras comprar o restaurar en la app: el servidor pregunta a RevenueCat y lo guarda. */
  @ApiBearerAuth()
  @Post('me/billing/sync')
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  sync(@CurrentUserId() userId: string): Promise<BillingStatus> {
    return this.billing.sync(userId);
  }

  /** Webhook de RevenueCat (compras, renovaciones, cancelaciones, reembolsos…). */
  @Public()
  @Post('billing/revenuecat')
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 120 } })
  async webhook(@Headers('authorization') auth: string | undefined, @Body({ schema: webhookSchema }) body: WebhookBody) {
    if (!webhookAuthOk(auth)) throw new UnauthorizedException(tr('Webhook no autorizado', 'Webhook not authorized'));
    await this.billing.onWebhook({
      type: body.event.type,
      app_user_id: body.event.app_user_id ?? undefined,
      original_app_user_id: body.event.original_app_user_id ?? undefined,
      aliases: body.event.aliases ?? undefined,
    });
    return { ok: true };
  }
}

@Module({
  controllers: [BillingController],
  providers: [BillingService, UsageService],
  exports: [BillingService],
})
export class BillingModule {}
