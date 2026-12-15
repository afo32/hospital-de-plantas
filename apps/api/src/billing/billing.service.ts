import { tr } from '@hdp/shared';
import { HttpException, Injectable, Logger } from '@nestjs/common';
import { type BillingStatus, PAYMENT_REQUIRED_STATUS } from '@hdp/shared';
import { env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsageService } from '../usage/usage.service.js';
import { getSubscriber, parsePacks, premiumUntilFrom, revenueCatConfigured } from './revenuecat.js';

/** De dónde sale la revisión de salud que se va a hacer. */
export type DiagnoseSource = 'legacy' | 'premium' | 'free' | 'credit';

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);
  private readonly packs = parsePacks(env.BILLING_PACKS);
  private readonly testEmails = BillingService.emailSet(env.BILLING_TEST_EMAILS);
  private readonly giftEmails = BillingService.emailSet(env.PREMIUM_FREE_EMAILS);

  private static emailSet(raw: string): Set<string> {
    return new Set(
      raw
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean),
    );
  }

  /** Premium regalado: está en PREMIUM_FREE_EMAILS. */
  private gifted(email: string): boolean {
    return this.giftEmails.has(email.toLowerCase());
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly usage: UsageService,
  ) {}

  private static month(): string {
    return new Date().toISOString().slice(0, 7);
  }

  /** Revisiones de salud hechas este mes (todas cuentan; las gratis se gastan primero). */
  private async usedThisMonth(userId: string): Promise<number> {
    const agg = await this.prisma.apiUsage.aggregate({
      where: { userId, kind: 'diagnose', day: { startsWith: BillingService.month() } },
      _sum: { count: true },
    });
    return agg._sum.count ?? 0;
  }

  /** Pagos activos para todo el mundo, o solo para los emails de prueba. */
  private enabledFor(email: string): boolean {
    return env.BILLING_ENABLED || this.testEmails.has(email.toLowerCase());
  }

  private static isPremium(user: { premiumUntil: Date | null }): boolean {
    return !!user.premiumUntil && user.premiumUntil > new Date();
  }

  async status(userId: string): Promise<BillingStatus> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { email: true, premiumUntil: true, premiumProduct: true, diagnosisCredits: true },
    });
    const paid = BillingService.isPremium(user);
    const gift = !paid && this.gifted(user.email);
    const premium = paid || gift;
    const freeUsed = await this.usedThisMonth(userId);
    return {
      enabled: this.enabledFor(user.email),
      premium,
      premiumUntil: paid ? user.premiumUntil!.toISOString() : null,
      premiumProduct: paid ? user.premiumProduct : null,
      premiumGift: gift,
      credits: user.diagnosisCredits,
      freePerMonth: env.FREE_DIAGNOSES_PER_MONTH,
      freeUsedThisMonth: Math.min(freeUsed, env.FREE_DIAGNOSES_PER_MONTH),
      freeLeft: Math.max(0, env.FREE_DIAGNOSES_PER_MONTH - freeUsed),
      premiumDailyLimit: env.PREMIUM_DIAGNOSE_DAILY_LIMIT,
      dailyLimit: env.DIAGNOSE_DAILY_LIMIT,
      usedToday: await this.usage.used(userId, 'diagnose'),
    };
  }

  /**
   * Antes de una revisión de salud: decide qué la paga o lanza un error.
   * Orden: Premium → gratis del mes → revisiones compradas → 402.
   */
  async checkDiagnose(userId: string): Promise<DiagnoseSource> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { email: true, premiumUntil: true, diagnosisCredits: true },
    });
    if (!this.enabledFor(user.email)) {
      await this.usage.assertAvailable(userId, 'diagnose', env.DIAGNOSE_DAILY_LIMIT);
      return 'legacy';
    }
    if (BillingService.isPremium(user) || this.gifted(user.email)) {
      await this.usage.assertAvailable(userId, 'diagnose', env.PREMIUM_DIAGNOSE_DAILY_LIMIT);
      return 'premium';
    }
    const source: DiagnoseSource | null =
      (await this.usedThisMonth(userId)) < env.FREE_DIAGNOSES_PER_MONTH ? 'free' : user.diagnosisCredits > 0 ? 'credit' : null;
    if (source) {
      // Límite diario para todos (evita abusos aunque tenga revisiones compradas).
      await this.usage.assertAvailable(userId, 'diagnose', env.DIAGNOSE_DAILY_LIMIT);
      return source;
    }
    throw new HttpException(
      tr(
        `Ya has usado tus ${env.FREE_DIAGNOSES_PER_MONTH} revisiones gratis de este mes. Hazte Premium o compra un paquete de revisiones para seguir.`,
        `You've used your ${env.FREE_DIAGNOSES_PER_MONTH} free health checks this month. Go Premium or buy a pack of checks to continue.`,
      ),
      PAYMENT_REQUIRED_STATUS,
    );
  }

  /** Cuando Claude confirma que hay una planta: se cuenta la revisión. Devuelve las que quedan hoy (o null). */
  async consumeDiagnose(userId: string, source: DiagnoseSource): Promise<number | null> {
    const limit = source === 'premium' ? env.PREMIUM_DIAGNOSE_DAILY_LIMIT : env.DIAGNOSE_DAILY_LIMIT;
    const left = await this.usage.record(userId, 'diagnose', limit);
    if (source === 'credit') {
      await this.prisma.user.updateMany({
        where: { id: userId, diagnosisCredits: { gt: 0 } },
        data: { diagnosisCredits: { decrement: 1 } },
      });
    }
    return source === 'legacy' || source === 'premium' ? left : null;
  }

  /** Pregunta a RevenueCat qué tiene comprado y lo guarda (Premium y paquetes nuevos). */
  async sync(userId: string): Promise<BillingStatus> {
    if (!revenueCatConfigured()) return this.status(userId);
    const sub = await getSubscriber(userId);

    const until = premiumUntilFrom(sub, env.REVENUECAT_ENTITLEMENT);
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        premiumUntil: until,
        premiumProduct: until ? (sub.entitlements[env.REVENUECAT_ENTITLEMENT]?.product_identifier ?? null) : null,
      },
    });

    // Paquetes: cada compra se suma una sola vez (BillingGrant guarda su id).
    for (const [productId, credits] of Object.entries(this.packs)) {
      const purchases = sub.non_subscriptions[productId] ?? [];
      if (!purchases.length) continue;
      const known = new Set(
        (await this.prisma.billingGrant.findMany({ where: { id: { in: purchases.map((p) => p.id) } }, select: { id: true } })).map(
          (g) => g.id,
        ),
      );
      for (const p of purchases) {
        if (known.has(p.id)) continue;
        try {
          await this.prisma.$transaction([
            this.prisma.billingGrant.create({ data: { id: p.id, userId, productId, credits } }),
            this.prisma.user.update({ where: { id: userId }, data: { diagnosisCredits: { increment: credits } } }),
          ]);
          this.logger.log(`Paquete ${productId} (+${credits}) para ${userId}`);
        } catch (err) {
          // Otra petición lo sumó a la vez (id repetido): no pasa nada.
          this.logger.debug(`Paquete ${p.id} ya sumado: ${(err as Error).message}`);
        }
      }
    }
    return this.status(userId);
  }

  /** Webhook de RevenueCat: vuelve a leer a la persona y guarda lo que diga RevenueCat. */
  async onWebhook(event: { type?: string; app_user_id?: string; original_app_user_id?: string; aliases?: string[] }) {
    const ids = [event.app_user_id, event.original_app_user_id, ...(event.aliases ?? [])].filter(
      (id): id is string => !!id && /^[0-9a-f-]{36}$/i.test(id),
    );
    if (!ids.length) return;
    const users = await this.prisma.user.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true } });
    for (const u of users) {
      try {
        await this.sync(u.id);
      } catch (err) {
        this.logger.error(`No se pudo sincronizar ${u.id} tras ${event.type}: ${(err as Error).message}`);
        throw err; // RevenueCat lo reintentará
      }
    }
  }
}
