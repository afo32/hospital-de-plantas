import { parsePacks, premiumUntilFrom, type RcSubscriber } from './revenuecat.js';

const now = new Date('2026-12-10T12:00:00Z');
const sub = (e: RcSubscriber['entitlements']): RcSubscriber => ({ entitlements: e, non_subscriptions: {} });

describe('RevenueCat', () => {
  it('lee los paquetes de la variable de entorno', () => {
    expect(parsePacks('revisiones_10:10, revisiones_30:30,malo:x,:5')).toEqual({ revisiones_10: 10, revisiones_30: 30 });
  });

  it('Premium activo, caducado, en periodo de gracia y de por vida', () => {
    const plus = (expires: string | null, grace: string | null = null) =>
      sub({ plus: { expires_date: expires, grace_period_expires_date: grace, product_identifier: 'plus_mensual', purchase_date: '2026-11-10T00:00:00Z' } });
    expect(premiumUntilFrom(plus('2027-01-10T00:00:00Z'), 'plus', now)?.toISOString()).toBe('2027-01-10T00:00:00.000Z');
    expect(premiumUntilFrom(plus('2026-12-01T00:00:00Z'), 'plus', now)).toBeNull();
    expect(premiumUntilFrom(plus('2026-12-01T00:00:00Z', '2026-12-15T00:00:00Z'), 'plus', now)?.toISOString()).toBe(
      '2026-12-15T00:00:00.000Z',
    );
    expect(premiumUntilFrom(plus(null), 'plus', now)?.getUTCFullYear()).toBe(2999);
    expect(premiumUntilFrom(sub({}), 'plus', now)).toBeNull();
  });
});
