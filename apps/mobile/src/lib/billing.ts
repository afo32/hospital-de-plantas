import { tr } from '@hdp/shared';
import { type BillingStatus, billingStatusSchema, PAYMENT_REQUIRED_STATUS } from '@hdp/shared';
import { Linking, Platform } from 'react-native';
import Purchases, {
  PACKAGE_TYPE,
  PRODUCT_CATEGORY,
  PURCHASES_ERROR_CODE,
  type PurchasesError,
  type PurchasesPackage,
} from 'react-native-purchases';
import { api, ApiError } from './api';

/**
 * Pagos con Google Play a través de RevenueCat.
 * La app compra; el servidor pregunta a RevenueCat qué tienes y es quien decide.
 */

const KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
const PACKAGE_NAME = 'com.hospitaldeplantas.app';

/** Solo hay tienda en Android y con la clave pública de RevenueCat configurada. */
export const storeAvailable = Platform.OS === 'android' && !!KEY;

let identifiedAs: string | null = null;

/** Al iniciar o cerrar sesión: RevenueCat usa el mismo id de usuario que el servidor. */
export async function identifyBilling(userId: string | null): Promise<void> {
  if (!storeAvailable) return;
  try {
    const configured = await Purchases.isConfigured();
    if (!userId) {
      if (configured && identifiedAs) await Purchases.logOut();
      identifiedAs = null;
      return;
    }
    if (!configured) Purchases.configure({ apiKey: KEY!, appUserID: userId });
    else if (identifiedAs !== userId) await Purchases.logIn(userId);
    identifiedAs = userId;
  } catch (err) {
    console.warn('RevenueCat:', err);
  }
}

export async function getBillingStatus(): Promise<BillingStatus> {
  return billingStatusSchema.parse(await api('/me/billing'));
}

/** El servidor vuelve a preguntar a RevenueCat (tras comprar o restaurar). */
export async function syncBilling(): Promise<BillingStatus> {
  return billingStatusSchema.parse(await api('/me/billing/sync', { method: 'POST' }));
}

export function isPaymentRequired(err: unknown): boolean {
  return err instanceof ApiError && err.status === PAYMENT_REQUIRED_STATUS;
}

export type StoreOptions = {
  monthly: PurchasesPackage | null;
  annual: PurchasesPackage | null;
  packs: PurchasesPackage[];
};

/** Planes y paquetes con su precio en la moneda de la persona (los pone Google Play). */
export async function loadStoreOptions(): Promise<StoreOptions | null> {
  if (!storeAvailable) return null;
  const offerings = await Purchases.getOfferings();
  const pkgs = offerings.current?.availablePackages ?? [];
  return {
    monthly: pkgs.find((p) => p.packageType === PACKAGE_TYPE.MONTHLY) ?? null,
    annual: pkgs.find((p) => p.packageType === PACKAGE_TYPE.ANNUAL) ?? null,
    packs: pkgs.filter((p) => p.product.productCategory === PRODUCT_CATEGORY.NON_SUBSCRIPTION),
  };
}

/** Compra un plan o un paquete. Devuelve null si la persona cancela. */
export async function buy(pkg: PurchasesPackage): Promise<BillingStatus | null> {
  try {
    await Purchases.purchasePackage(pkg);
  } catch (err) {
    const e = err as PurchasesError;
    if (e?.userCancelled || e?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return null;
    if (e?.code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) {
      throw new Error(tr('El pago está pendiente. Cuando Google Play lo confirme, se activará solo.', 'The payment is pending. It will activate once Google Play confirms it.'));
    }
    throw new Error(e?.message || tr('No se pudo completar la compra.', 'Couldn\'t complete the purchase.'));
  }
  return syncBilling();
}

/** "Restaurar compras": por si cambias de móvil o reinstalas. */
export async function restore(): Promise<BillingStatus> {
  if (storeAvailable) await Purchases.restorePurchases();
  return syncBilling();
}

/** Cancelar o cambiar la suscripción se hace en Google Play. */
export function openManageSubscriptions(): void {
  void Linking.openURL(`https://play.google.com/store/account/subscriptions?package=${PACKAGE_NAME}`);
}

/** "Hospital de Plantas+ (Hospital de Plantas)" → "Hospital de Plantas+" */
export function cleanTitle(title: string): string {
  return title.replace(/\s*\([^)]*\)\s*$/, '').trim();
}

/** Cuánto se ahorra con el plan anual frente a 12 meses del mensual. */
export function annualSaving(monthly: PurchasesPackage | null, annual: PurchasesPackage | null): number | null {
  if (!monthly || !annual) return null;
  const full = monthly.product.price * 12;
  if (full <= 0) return null;
  const pct = Math.round((1 - annual.product.price / full) * 100);
  return pct > 0 ? pct : null;
}
