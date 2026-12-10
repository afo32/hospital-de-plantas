import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';

/**
 * Cliente mínimo de la API REST v1 de RevenueCat.
 * La app compra con Google Play a través del SDK de RevenueCat; el servidor
 * pregunta aquí qué tiene comprado cada persona (fuente de la verdad).
 */

type RcEntitlement = {
  expires_date: string | null;
  grace_period_expires_date?: string | null;
  product_identifier: string;
  purchase_date: string;
};

type RcNonSubscription = {
  id: string;
  purchase_date: string;
  store?: string;
  is_sandbox?: boolean;
  store_transaction_id?: string;
};

export type RcSubscriber = {
  entitlements: Record<string, RcEntitlement>;
  non_subscriptions: Record<string, RcNonSubscription[]>;
};

export function revenueCatConfigured(): boolean {
  return !!env.REVENUECAT_SECRET_KEY;
}

async function call(method: 'GET' | 'DELETE', appUserId: string): Promise<Response> {
  return fetch(`${env.REVENUECAT_API_URL}/subscribers/${encodeURIComponent(appUserId)}`, {
    method,
    headers: { Authorization: `Bearer ${env.REVENUECAT_SECRET_KEY}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
}

/** Lo que RevenueCat sabe de esta persona (crea el cliente si no existe). */
export async function getSubscriber(appUserId: string): Promise<RcSubscriber> {
  const res = await call('GET', appUserId);
  if (!res.ok) throw new Error(`RevenueCat respondió ${res.status}`);
  const body = (await res.json()) as { subscriber?: Partial<RcSubscriber> };
  return {
    entitlements: body.subscriber?.entitlements ?? {},
    non_subscriptions: body.subscriber?.non_subscriptions ?? {},
  };
}

/** Al borrar la cuenta: que RevenueCat olvide también a esta persona. */
export async function deleteSubscriber(appUserId: string): Promise<void> {
  if (!revenueCatConfigured()) return;
  const res = await call('DELETE', appUserId);
  if (!res.ok && res.status !== 404) throw new Error(`RevenueCat respondió ${res.status}`);
}

/** "revisiones_10:10,revisiones_30:30" → { revisiones_10: 10, revisiones_30: 30 } */
export function parsePacks(raw: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const part of raw.split(',')) {
    const [id, n] = part.split(':').map((s) => s.trim());
    const credits = Number(n);
    if (id && Number.isInteger(credits) && credits > 0) out[id] = credits;
  }
  return out;
}

/** Hasta cuándo dura Premium según el entitlement (null = no tiene). Sin fecha = de por vida. */
export function premiumUntilFrom(sub: RcSubscriber, entitlement: string, now = new Date()): Date | null {
  const e = sub.entitlements[entitlement];
  if (!e) return null;
  if (e.expires_date === null) return new Date('2999-12-31T00:00:00Z');
  const dates = [e.expires_date, e.grace_period_expires_date].filter((d): d is string => !!d).map((d) => new Date(d));
  const until = new Date(Math.max(...dates.map((d) => d.getTime())));
  return until > now ? until : null;
}

/** Compara la cabecera Authorization del webhook sin filtrar por tiempos. */
export function webhookAuthOk(header: string | undefined): boolean {
  const expected = env.REVENUECAT_WEBHOOK_AUTH;
  if (!expected) return false;
  const h = (s: string) => createHash('sha256').update(s).digest();
  const got = (header ?? '').replace(/^Bearer\s+/i, '');
  return timingSafeEqual(h(got), h(expected.replace(/^Bearer\s+/i, '')));
}
