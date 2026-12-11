import { z } from 'zod';

/** Estado de pagos de la persona: Premium, paquetes y revisiones gratis. */
export const billingStatusSchema = z.object({
  /** false = los pagos aún no están activos en el servidor */
  enabled: z.boolean(),
  premium: z.boolean(),
  /** Hasta cuándo dura Premium (ISO); null si no tiene */
  premiumUntil: z.string().nullable(),
  premiumProduct: z.string().nullable(),
  /** Premium regalado (lista PREMIUM_FREE_EMAILS del servidor): sin fecha ni suscripción */
  premiumGift: z.boolean().default(false),
  /** Revisiones de paquetes sin usar */
  credits: z.number().int(),
  freePerMonth: z.number().int(),
  freeUsedThisMonth: z.number().int(),
  /** Revisiones gratis que quedan este mes */
  freeLeft: z.number().int(),
  premiumDailyLimit: z.number().int(),
  /** Límite diario sin Premium (anti-abuso) */
  dailyLimit: z.number().int(),
  usedToday: z.number().int(),
});
export type BillingStatus = z.infer<typeof billingStatusSchema>;

/** Respuesta 402: no le quedan revisiones. */
export const PAYMENT_REQUIRED_STATUS = 402;
