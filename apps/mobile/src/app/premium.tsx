import { tr } from '@hdp/shared';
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
import { months } from '@/lib/dates';
import { colors, radius, space } from '@/theme/tokens';

const longDate = (iso: string) => {
  const d = new Date(iso);
  return tr(`${d.getDate()} de ${months()[d.getMonth()]} de ${d.getFullYear()}`, `${d.getDate()} ${months()[d.getMonth()]} ${d.getFullYear()}`);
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
      setError(err instanceof Error ? err.message : tr('No se pudo cargar.', 'Couldn\'t load.'));
    }
    try {
      setStore(await loadStoreOptions());
    } catch {
      setError(tr('No se pudieron cargar los precios de Google Play. Revisa tu conexión.', 'Couldn\'t load Google Play prices. Check your connection.'));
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
        if (done) Alert.alert(tr('¡Gracias! 🌿', 'Thank you! 🌿'), done(s));
      }
    } catch (err) {
      Alert.alert(tr('No se pudo completar', 'Couldn\'t complete'), err instanceof Error ? err.message : tr('Inténtalo de nuevo.', 'Try again.'));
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
          {tr('Revisa la salud de tus plantas siempre que lo necesites. Todo lo demás de la app sigue siendo gratis.', 'Check your plants\' health whenever you need. Everything else in the app stays free.')}</AppText>
      </View>

      {error ? <Banner tone="warning" title={error} /> : null}
      {status && !status.enabled ? (
        <Banner title={tr('Los pagos aún no están activos', 'Payments aren\'t active yet')}>
          <AppText variant="small">{tr('Por ahora las revisiones de salud son gratis (hasta ', 'For now health checks are free (up to ')}{status.dailyLimit} {tr(' al día).', ' a day).')}</AppText>
        </Banner>
      ) : null}
      {!storeAvailable ? <Banner title={tr('Las compras solo están disponibles en la app de Android.', 'Purchases are only available in the Android app.')} /> : null}

      {/* Lo que tienes ahora */}
      {status ? (
        <Card style={styles.gap}>
          <AppText variant="label" color={colors.gold}>
            {tr('TU CUENTA', 'YOUR ACCOUNT')}</AppText>
          {status.premium && status.premiumGift ? (
            <>
              <AppText variant="bodyStrong" color={colors.mossDeep}>
                {tr('🎁 Tienes Premium de regalo', '🎁 You have Premium as a gift')}</AppText>
              <AppText variant="small" color={colors.barkSoft}>
                {tr('Hasta ', 'Up to ')}{status.premiumDailyLimit} {tr(' revisiones de salud al día, sin pagar nada.', ' health checks a day, at no cost.')}</AppText>
            </>
          ) : status.premium ? (
            <>
              <AppText variant="bodyStrong" color={colors.mossDeep}>
                {tr('✨ Eres Premium', '✨ You\'re Premium')}{status.premiumUntil ? tr(` hasta el ${longDate(status.premiumUntil)}`, ` until ${longDate(status.premiumUntil)}`) : ''}
              </AppText>
              <AppText variant="small" color={colors.barkSoft}>
                {tr('Hasta ', 'Up to ')}{status.premiumDailyLimit} {tr(' revisiones de salud al día. Se renueva sola salvo que la canceles.', ' health checks a day. It renews automatically unless you cancel it.')}</AppText>
              <Button label={tr('Gestionar suscripción en Google Play', 'Manage subscription in Google Play')} variant="outline" onPress={openManageSubscriptions} />
            </>
          ) : (
            <AppText>
              {tr('Te quedan ', 'You have ')}<AppText variant="bodyStrong">{status.freeLeft}</AppText> de {status.freePerMonth} {tr(' revisiones gratis este mes.', ' free checks left this month.')}</AppText>
          )}
          {status.credits > 0 ? (
            <AppText>
              {tr('Tienes ', 'You have ')}<AppText variant="bodyStrong">{status.credits}</AppText> {tr(' revisiones compradas', ' bought checks')}{status.premium ? tr(' (se guardan para cuando no tengas Premium).', ' (kept for when you don\'t have Premium).') : '.'}
            </AppText>
          ) : null}
        </Card>
      ) : null}

      {/* Suscripción */}
      {!status?.premium ? (
        <Card style={styles.gap}>
          <AppText variant="title" color={colors.mossDeep}>
            {tr('Hazte Premium', 'Go Premium')}</AppText>
          {[
            tr(`Hasta ${status?.premiumDailyLimit ?? 5} revisiones de salud al día, sin contar las del mes`, `Up to ${status?.premiumDailyLimit ?? 5} health checks a day, on top of the monthly ones`),
            tr('Diagnóstico con preguntas y plan de tratamiento paso a paso', 'Diagnosis with questions and a step-by-step treatment plan'),
            tr('Ayudas a que la app siga creciendo 🌱', 'You help the app keep growing 🌱'),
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
              title={tr('Anual', 'Yearly')}
              price={tr(`${store.annual.product.priceString} al año`, `${store.annual.product.priceString} a year`)}
              hint={store.annual.product.pricePerMonthString ? tr(`Sale a ${store.annual.product.pricePerMonthString} al mes`, `Works out at ${store.annual.product.pricePerMonthString} a month`) : null}
              badge={saving ? tr(`Ahorra ${saving} %`, `Save ${saving}%`) : null}
            />
          ) : null}
          {store?.monthly ? (
            <PlanOption
              selected={plan === 'monthly'}
              onPress={() => setPlan('monthly')}
              title={tr('Mensual', 'Monthly')}
              price={tr(`${store.monthly.product.priceString} al mes`, `${store.monthly.product.priceString} a month`)}
              hint={tr('Cancela cuando quieras', 'Cancel anytime')}
              badge={null}
            />
          ) : null}
          {canBuy && store && !store.annual && !store.monthly ? (
            <AppText variant="small" color={colors.barkSoft}>
              {tr('Los planes aún no están disponibles en tu país.', 'Plans aren\'t available in your country yet.')}</AppText>
          ) : null}

          <Button
            label={tr('Suscribirme', 'Subscribe')}
            disabled={!canBuy || !chosen}
            loading={busy === 'sub'}
            onPress={() =>
              chosen &&
              void run('sub', () => buy(chosen), () => tr('Ya eres Premium. Puedes revisar la salud de tus plantas cuando quieras.', 'You\'re Premium now. You can check your plants\' health whenever you like.'))
            }
          />
          <AppText variant="small" color={colors.barkSoft} center>
            {tr('La suscripción se renueva sola al final de cada periodo y la cobra Google Play. Puedes cancelarla cuando quieras desde Google Play → Pagos y suscripciones.', 'The subscription renews automatically at the end of each period and is charged by Google Play. You can cancel anytime in Google Play → Payments & subscriptions.')}</AppText>
        </Card>
      ) : null}

      {/* Paquetes */}
      <Card style={styles.gap}>
        <AppText variant="title" color={colors.mossDeep}>
          {tr('¿Solo de vez en cuando?', 'Just now and then?')}</AppText>
        <AppText color={colors.barkSoft}>
          {tr('Compra revisiones sueltas, sin suscripción. No caducan y se usan cuando se acaban las gratis del mes.', 'Buy single checks, no subscription. They never expire and are used once the monthly free ones run out.')}</AppText>
        {(store?.packs ?? []).map((p) => (
          <View key={p.identifier} style={styles.pack}>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{cleanTitle(p.product.title)}</AppText>
              <AppText variant="small" color={colors.barkSoft}>
                {p.product.priceString} {tr(' · pago único', ' · one-off payment')}</AppText>
            </View>
            <Button
              label={tr('Comprar', 'Buy')}
              variant="outline"
              disabled={!canBuy}
              loading={busy === p.identifier}
              onPress={() =>
                void run(p.identifier, () => buy(p), (s) => tr(`Listo: ahora tienes ${s.credits} revisiones compradas.`, `Done: you now have ${s.credits} bought checks.`))
              }
            />
          </View>
        ))}
        {storeAvailable && store && !store.packs.length ? (
          <AppText variant="small" color={colors.barkSoft}>
            {tr('Los paquetes aún no están disponibles.', 'Packs aren\'t available yet.')}</AppText>
        ) : null}
      </Card>

      <Button
        label={tr('Restaurar compras', 'Restore purchases')}
        variant="ghost"
        loading={busy === 'restore'}
        onPress={() => void run('restore', restore, () => tr('Hemos revisado tus compras de Google Play.', 'We\'ve checked your Google Play purchases.'))}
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
