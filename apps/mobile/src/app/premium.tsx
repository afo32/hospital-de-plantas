import type { BillingStatus } from '@hdp/shared';
import { Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { PurchasesPackage } from 'react-native-purchases';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CheckIcon } from '@/components/icons';
import {
  annualSaving,
  buy,
  cleanTitle,
  getBillingStatus,
  loadStoreOptions,
  openManageSubscriptions,
  restore,
  storeAvailable,
  type StoreOptions,
} from '@/lib/billing';
import { colors, radius, space } from '@/theme/tokens';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const longDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
};

/** Hospital de Plantas+: suscripción y paquetes de revisiones de salud. */
export default function PremiumScreen() {
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [store, setStore] = useState<StoreOptions | null>(null);
  const [plan, setPlan] = useState<'annual' | 'monthly'>('annual');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setStatus(await getBillingStatus());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar.');
    }
    try {
      setStore(await loadStoreOptions());
    } catch {
      setError('No se pudieron cargar los precios de Google Play. Revisa tu conexión.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (key: string, action: () => Promise<BillingStatus | null>, done?: (s: BillingStatus) => string) => {
    setBusy(key);
    try {
      const s = await action();
      if (s) {
        setStatus(s);
        if (done) Alert.alert('¡Gracias! 🌿', done(s));
      }
    } catch (err) {
      Alert.alert('No se pudo completar', err instanceof Error ? err.message : 'Inténtalo de nuevo.');
    } finally {
      setBusy(null);
    }
  };

  if (!status && !error) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator color={colors.moss} />
      </View>
    );
  }

  const chosen: PurchasesPackage | null = (plan === 'annual' ? store?.annual : store?.monthly) ?? null;
  const saving = annualSaving(store?.monthly ?? null, store?.annual ?? null);
  const canBuy = storeAvailable && !!status?.enabled;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Hospital de Plantas+' }} />

      <View style={styles.hero}>
        <AppText variant="hero" color={colors.mossDeep} center>
          Hospital de Plantas+
        </AppText>
        <AppText color={colors.barkSoft} center>
          Revisa la salud de tus plantas siempre que lo necesites. Todo lo demás de la app sigue siendo gratis.
        </AppText>
      </View>

      {error ? <Banner tone="warning" title={error} /> : null}
      {status && !status.enabled ? (
        <Banner title="Los pagos aún no están activos">
          <AppText variant="small">Por ahora las revisiones de salud son gratis (hasta {status.dailyLimit} al día).</AppText>
        </Banner>
      ) : null}
      {!storeAvailable ? <Banner title="Las compras solo están disponibles en la app de Android." /> : null}

      {/* Lo que tienes ahora */}
      {status ? (
        <Card style={styles.gap}>
          <AppText variant="label" color={colors.gold}>
            TU CUENTA
          </AppText>
          {status.premium && status.premiumGift ? (
            <>
              <AppText variant="bodyStrong" color={colors.mossDeep}>
                🎁 Tienes Premium de regalo
              </AppText>
              <AppText variant="small" color={colors.barkSoft}>
                Hasta {status.premiumDailyLimit} revisiones de salud al día, sin pagar nada.
              </AppText>
            </>
          ) : status.premium ? (
            <>
              <AppText variant="bodyStrong" color={colors.mossDeep}>
                ✨ Eres Premium{status.premiumUntil ? ` hasta el ${longDate(status.premiumUntil)}` : ''}
              </AppText>
              <AppText variant="small" color={colors.barkSoft}>
                Hasta {status.premiumDailyLimit} revisiones de salud al día. Se renueva sola salvo que la canceles.
              </AppText>
              <Button label="Gestionar suscripción en Google Play" variant="outline" onPress={openManageSubscriptions} />
            </>
          ) : (
            <AppText>
              Te quedan <AppText variant="bodyStrong">{status.freeLeft}</AppText> de {status.freePerMonth} revisiones
              gratis este mes.
            </AppText>
          )}
          {status.credits > 0 ? (
            <AppText>
              Tienes <AppText variant="bodyStrong">{status.credits}</AppText> revisiones compradas
              {status.premium ? ' (se guardan para cuando no tengas Premium).' : '.'}
            </AppText>
          ) : null}
        </Card>
      ) : null}

      {/* Suscripción */}
      {!status?.premium ? (
        <Card style={styles.gap}>
          <AppText variant="title" color={colors.mossDeep}>
            Hazte Premium
          </AppText>
          {[
            `Hasta ${status?.premiumDailyLimit ?? 5} revisiones de salud al día, sin contar las del mes`,
            'Diagnóstico con preguntas y plan de tratamiento paso a paso',
            'Ayudas a que la app siga creciendo 🌱',
          ].map((t) => (
            <View key={t} style={styles.benefit}>
              <CheckIcon color={colors.moss} size={16} />
              <AppText style={styles.flex}>{t}</AppText>
            </View>
          ))}

          {store?.annual ? (
            <PlanOption
              selected={plan === 'annual'}
              onPress={() => setPlan('annual')}
              title="Anual"
              price={`${store.annual.product.priceString} al año`}
              hint={store.annual.product.pricePerMonthString ? `Sale a ${store.annual.product.pricePerMonthString} al mes` : null}
              badge={saving ? `Ahorra ${saving} %` : null}
            />
          ) : null}
          {store?.monthly ? (
            <PlanOption
              selected={plan === 'monthly'}
              onPress={() => setPlan('monthly')}
              title="Mensual"
              price={`${store.monthly.product.priceString} al mes`}
              hint="Cancela cuando quieras"
              badge={null}
            />
          ) : null}
          {canBuy && store && !store.annual && !store.monthly ? (
            <AppText variant="small" color={colors.barkSoft}>
              Los planes aún no están disponibles en tu país.
            </AppText>
          ) : null}

          <Button
            label="Suscribirme"
            disabled={!canBuy || !chosen}
            loading={busy === 'sub'}
            onPress={() =>
              chosen &&
              void run('sub', () => buy(chosen), () => 'Ya eres Premium. Puedes revisar la salud de tus plantas cuando quieras.')
            }
          />
          <AppText variant="small" color={colors.barkSoft} center>
            La suscripción se renueva sola al final de cada periodo y la cobra Google Play. Puedes cancelarla cuando
            quieras desde Google Play → Pagos y suscripciones.
          </AppText>
        </Card>
      ) : null}

      {/* Paquetes */}
      <Card style={styles.gap}>
        <AppText variant="title" color={colors.mossDeep}>
          ¿Solo de vez en cuando?
        </AppText>
        <AppText color={colors.barkSoft}>
          Compra revisiones sueltas, sin suscripción. No caducan y se usan cuando se acaban las gratis del mes.
        </AppText>
        {(store?.packs ?? []).map((p) => (
          <View key={p.identifier} style={styles.pack}>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{cleanTitle(p.product.title)}</AppText>
              <AppText variant="small" color={colors.barkSoft}>
                {p.product.priceString} · pago único
              </AppText>
            </View>
            <Button
              label="Comprar"
              variant="outline"
              disabled={!canBuy}
              loading={busy === p.identifier}
              onPress={() =>
                void run(p.identifier, () => buy(p), (s) => `Listo: ahora tienes ${s.credits} revisiones compradas.`)
              }
            />
          </View>
        ))}
        {storeAvailable && store && !store.packs.length ? (
          <AppText variant="small" color={colors.barkSoft}>
            Los paquetes aún no están disponibles.
          </AppText>
        ) : null}
      </Card>

      <Button
        label="Restaurar compras"
        variant="ghost"
        loading={busy === 'restore'}
        onPress={() => void run('restore', restore, () => 'Hemos revisado tus compras de Google Play.')}
      />
    </ScrollView>
  );
}

function PlanOption(props: {
  selected: boolean;
  onPress: () => void;
  title: string;
  price: string;
  hint: string | null;
  badge: string | null;
}) {
  return (
    <Pressable
      onPress={props.onPress}
      style={[styles.plan, props.selected && styles.planOn]}
      accessibilityRole="radio"
      accessibilityState={{ selected: props.selected }}
    >
      <View style={[styles.radio, props.selected && styles.radioOn]}>
        {props.selected ? <CheckIcon color={colors.vellum} size={12} /> : null}
      </View>
      <View style={styles.flex}>
        <View style={styles.planHead}>
          <AppText variant="bodyStrong">{props.title}</AppText>
          {props.badge ? (
            <View style={styles.badge}>
              <AppText variant="small" color={colors.vellum}>
                {props.badge}
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText>{props.price}</AppText>
        {props.hint ? (
          <AppText variant="small" color={colors.barkSoft}>
            {props.hint}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.parchment },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { padding: space.md, gap: space.md, paddingBottom: space.xxl },
  hero: { gap: space.sm, paddingVertical: space.sm },
  gap: { gap: space.sm },
  flex: { flex: 1 },
  benefit: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  plan: {
    flexDirection: 'row',
    gap: space.md,
    alignItems: 'center',
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  planOn: { borderColor: colors.moss, backgroundColor: '#EEF2E4' },
  planHead: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.moss,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { backgroundColor: colors.moss },
  badge: { backgroundColor: colors.gold, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 1 },
  pack: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
});
