import { tr } from '@hdp/shared';
import type { BillingStatus, HealthResponse, Place, UpdateMeInput } from '@hdp/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Alert, Linking, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { SearchField } from '@/components/SearchField';
import { API_URL, getHealth } from '@/lib/api';
import { getBillingStatus } from '@/lib/billing';
import { detectLocation, placeLabel, searchPlaces } from '@/lib/location';
import { ensureNotificationPermission, syncReminders } from '@/lib/notifications';
import { registerPushToken } from '@/lib/push';
import { deleteMyAccount } from '@/lib/sharing';
import { gardenLabel, ROLE_LABELS } from '@hdp/shared';
import { colors, radius, space } from '@/theme/tokens';

const HOURS = [7, 8, 9, 10, 12, 14, 18, 20, 21];

export default function ProfileScreen() {
  const { user, signOut, updateMe } = useAuth();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [billing, setBilling] = useState<BillingStatus | null>(null);

  // Se recarga al volver a esta pestaña (por ejemplo, después de comprar).
  useFocusEffect(
    useCallback(() => {
      getBillingStatus()
        .then(setBilling)
        .catch(() => undefined);
    }, []),
  );
  const [locating, setLocating] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [places, setPlaces] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [notifGranted, setNotifGranted] = useState<boolean | null>(null);
  const searchId = useRef(0);

  const check = useCallback(async () => {
    setHealth(null);
    setHealthError('');
    try {
      setHealth(await getHealth());
    } catch (err) {
      setHealthError(err instanceof Error ? err.message : tr('Error desconocido', 'Unknown error'));
    }
  }, []);

  // El estado del servidor solo lo ven los administradores.
  const isAdmin = !!user?.isAdmin;
  useEffect(() => {
    if (isAdmin) void check();
  }, [check, isAdmin]);

  useEffect(() => {
    if (Platform.OS !== 'web') ensureNotificationPermission(false).then(setNotifGranted);
  }, []);

  // Buscar ciudad a mano (400 ms después de dejar de escribir).
  useEffect(() => {
    const q = cityQuery.trim();
    if (q.length < 2) {
      setPlaces([]);
      return;
    }
    const id = ++searchId.current;
    setSearching(true);
    const t = setTimeout(async () => {
      const results = await searchPlaces(q).catch(() => []);
      if (id === searchId.current) {
        setPlaces(results);
        setSearching(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [cityQuery]);

  /** Guarda en el servidor y reprograma los avisos con los nuevos ajustes. */
  const save = async (input: UpdateMeInput) => {
    try {
      await updateMe(input);
      void syncReminders().catch(() => undefined);
    } catch (err) {
      Alert.alert(tr('No se pudo guardar', 'Couldn\'t save'), err instanceof Error ? err.message : tr('Inténtalo de nuevo.', 'Try again.'));
    }
  };

  const useGps = async () => {
    setLocating(true);
    try {
      const loc = await detectLocation();
      await save(loc);
    } catch (err) {
      Alert.alert(tr('Ubicación', 'Location'), err instanceof Error ? err.message : tr('No se pudo obtener la ubicación.', 'Couldn\'t get your location.'));
    } finally {
      setLocating(false);
    }
  };

  const pickPlace = async (p: Place) => {
    setCityQuery('');
    setPlaces([]);
    await save({ lat: p.lat, lon: p.lon, city: p.name, ...(p.timezone ? { timezone: p.timezone } : {}) });
  };

  const enableNotifications = async () => {
    const ok = await ensureNotificationPermission(true);
    setNotifGranted(ok);
    if (ok) {
      await syncReminders().catch(() => undefined);
      void registerPushToken();
    }
    if (!ok)
      Alert.alert(
        tr('Avisos desactivados', 'Reminders turned off'),
        tr('Actívalos en los ajustes del móvil → Apps → Hospital de Plantas → Notificaciones.', 'Turn them on in your phone settings → Apps → Hospital de Plantas → Notifications.'),
      );
  };

  const confirmSignOut = () => {
    const go = async () => {
      setSigningOut(true);
      await signOut();
    };
    if (Platform.OS === 'web') return void go();
    Alert.alert(tr('Cerrar sesión', 'Sign out'), tr('¿Seguro que quieres salir del jardín?', 'Are you sure you want to leave the garden?'), [
      { text: tr('Cancelar', 'Cancel'), style: 'cancel' },
      { text: tr('Cerrar sesión', 'Sign out'), style: 'destructive', onPress: () => void go() },
    ]);
  };

  const confirmDelete = () => {
    const go = async () => {
      setDeleting(true);
      try {
        await deleteMyAccount();
        await signOut();
      } catch (err) {
        setDeleting(false);
        Alert.alert(tr('No se pudo borrar la cuenta', 'Couldn\'t delete the account'), err instanceof Error ? err.message : tr('Inténtalo de nuevo.', 'Try again.'));
      }
    };
    const message =
      tr('Se borrarán tu cuenta, tus jardines (los que no compartes), plantas, notas y fotos. Los jardines compartidos de los que eres dueño pasarán a otra persona. No se puede deshacer.', 'Your account, your gardens (the ones you don\'t share), plants, notes and photos will be deleted. Shared gardens you own will pass to someone else. This can\'t be undone.') +
      (billing?.premium ? tr('\n\nTu suscripción Premium NO se cancela sola: cancélala en Google Play → Pagos y suscripciones.', '\n\nYour Premium subscription is NOT cancelled automatically: cancel it in Google Play → Payments & subscriptions.') : '');
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(tr(`${message}\n\n¿Borrar tu cuenta?`, `${message}\n\nDelete your account?`))) void go();
      return;
    }
    Alert.alert(tr('¿Borrar tu cuenta?', 'Delete your account?'), message, [
      { text: tr('Cancelar', 'Cancel'), style: 'cancel' },
      {
        text: tr('Borrar', 'Delete'),
        style: 'destructive',
        onPress: () =>
          Alert.alert(tr('Última confirmación', 'Final confirmation'), tr('Todo se borrará ahora mismo.', 'Everything will be deleted right now.'), [
            { text: tr('Cancelar', 'Cancel'), style: 'cancel' },
            { text: tr('Sí, borrar todo', 'Yes, delete everything'), style: 'destructive', onPress: () => void go() },
          ]),
      },
    ]);
  };

  if (!user) return null;

  return (
    <Screen title={tr('Perfil', 'Profile')} subtitle={tr('Tu rincón del jardín', 'Your corner of the garden')}>
      <Card>
        <AppText variant="heading" color={colors.mossDeep}>
          {user.name ?? tr('Jardinero', 'Gardener')}
        </AppText>
        <AppText color={colors.barkSoft}>{user.email}</AppText>
      </Card>

      {/* Hospital de Plantas+ (solo cuando los pagos están activos) */}
      {billing?.enabled ? (
        <Card>
          <AppText variant="heading" color={colors.mossDeep}>
            Hospital de Plantas+
          </AppText>
          <AppText color={colors.barkSoft}>
            {billing.premium
              ? billing.premiumGift
                ? tr('🎁 Tienes Premium de regalo.', '🎁 You have Premium as a gift.')
                : tr('✨ Eres Premium. ¡Gracias por cuidar también de la app!', '✨ You\'re Premium. Thanks for looking after the app too!')
              : tr(`Te quedan ${billing.freeLeft} de ${billing.freePerMonth} revisiones de salud gratis este mes${billing.credits ? ` y ${billing.credits} compradas` : ''}.`, `You have ${billing.freeLeft} of ${billing.freePerMonth} free health checks left this month${billing.credits ? ` and ${billing.credits} bought` : ''}.`)}
          </AppText>
          <Button
            label={billing.premium ? tr('Ver mi suscripción', 'View my subscription') : tr('Hazte Premium o compra revisiones', 'Go Premium or buy health checks')}
            variant="outline"
            onPress={() => router.push('/premium')}
          />
        </Card>
      ) : null}

      {/* Jardines */}
      <Card>
        <AppText variant="heading" color={colors.mossDeep}>
          {tr('Tus jardines', 'Your gardens')}</AppText>
        {user.gardens.map((g) => (
          <AppText key={g.id}>
            {g.id === user.defaultGardenId ? '🌿 ' : '· '}
            {gardenLabel(g)}
            <AppText variant="small" color={colors.barkSoft}>
              {' '}
              ({ROLE_LABELS[g.role].toLowerCase()})
            </AppText>
          </AppText>
        ))}
        <Button label={tr('Gestionar y compartir', 'Manage and share')} variant="outline" onPress={() => router.push('/gardens')} />
        <Button label={tr('Unirme con un código', 'Join with a code')} variant="ghost" onPress={() => router.push('/unirse')} />
      </Card>

      {/* Ubicación */}
      <Card>
        <AppText variant="heading" color={colors.mossDeep}>
          {tr('Tu zona', 'Your area')}</AppText>
        <AppText color={colors.barkSoft}>
          {user.lat != null
            ? tr(`${user.city ?? 'Ubicación guardada'} · zona horaria ${user.timezone}`, `${user.city ?? 'Saved location'} · time zone ${user.timezone}`)
            : tr('Sin ubicación: no podemos decirte si tus plantas pueden estar fuera ni avisarte de heladas.', 'No location: we can\'t tell you if your plants can go outside or warn you about frost.')}
        </AppText>
        {Platform.OS !== 'web' ? (
          <Button
            label={user.lat != null ? tr('Actualizar con mi ubicación', 'Update with my location') : tr('Usar mi ubicación', 'Use my location')}
            onPress={useGps}
            loading={locating}
          />
        ) : null}
        <AppText variant="small" color={colors.barkSoft}>
          {tr('O busca tu ciudad (guardamos una ubicación aproximada, a ~1 km):', 'Or search for your town (we store an approximate location, ~1 km):')}</AppText>
        <SearchField value={cityQuery} onChangeText={setCityQuery} placeholder={tr('Escribe tu ciudad o pueblo', 'Type your town or city')} />
        {searching ? <ActivityIndicator color={colors.moss} /> : null}
        {places.map((p) => (
          <Pressable
            key={`${p.lat},${p.lon}`}
            onPress={() => pickPlace(p)}
            style={({ pressed }) => [styles.place, pressed && styles.placePressed]}
            accessibilityRole="button"
          >
            <AppText>{placeLabel(p)}</AppText>
          </Pressable>
        ))}
      </Card>

      {/* Avisos */}
      <Card>
        <AppText variant="heading" color={colors.mossDeep}>
          {tr('Avisos', 'Reminders')}</AppText>
        {notifGranted === false ? <Button label={tr('Activar avisos en este móvil', 'Turn on reminders on this phone')} onPress={enableNotifications} /> : null}
        <AppText variant="label" color={colors.gold}>
          {tr('HORA DEL AVISO DIARIO', 'DAILY REMINDER TIME')}</AppText>
        <View style={styles.hours}>
          {HOURS.map((h) => {
            const active = user.reminderHour === h;
            return (
              <Pressable
                key={h}
                onPress={() => save({ reminderHour: h })}
                style={[styles.hour, active && styles.hourActive]}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
              >
                <AppText variant="label" color={active ? colors.vellum : colors.bark}>
                  {String(h).padStart(2, '0')}:00
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <ToggleRow label={tr('Riego', 'Watering')} value={user.notifyWater} onChange={(v) => save({ notifyWater: v })} />
        <ToggleRow label={tr('Abono y trasplante', 'Fertilizing and repotting')} value={user.notifyCare} onChange={(v) => save({ notifyCare: v })} />
        <ToggleRow
          label={tr('Alertas de helada y calor (a las 18:00)', 'Frost and heat alerts (at 18:00)')}
          value={user.notifyWeather}
          onChange={(v) => save({ notifyWeather: v })}
        />
        <ToggleRow
          label={tr('Lo que hacen otras personas en tus jardines compartidos', 'What other people do in your shared gardens')}
          value={user.notifyGarden}
          onChange={(v) => save({ notifyGarden: v })}
        />
      </Card>

      {/* Sugerencias */}
      <Card>
        <AppText variant="heading" color={colors.mossDeep}>
          {tr('Ideas y sugerencias', 'Ideas and suggestions')}
        </AppText>
        <AppText variant="small" color={colors.barkSoft}>
          {tr(
            '¿Te gustaría que la app hiciera algo más, cambiarías algo o algo falla? Cuéntanoslo.',
            'Would you like the app to do something more, would you change something, or is something broken? Tell us.',
          )}
        </AppText>
        <Button label={tr('Enviar sugerencia', 'Send suggestion')} variant="outline" onPress={() => router.push('/feedback')} />
        {user.isAdmin ? (
          <Button label={tr('Sugerencias recibidas', 'Suggestions received')} variant="ghost" onPress={() => router.push('/feedback/inbox')} />
        ) : null}
      </Card>

      {/* Servidor (solo administradores) */}
      {user.isAdmin ? (
        <Card>
          <AppText variant="heading" color={colors.mossDeep}>
            {tr('Conexión con el servidor', 'Server connection')}</AppText>
          <AppText variant="small" color={colors.barkSoft}>
            {API_URL}
          </AppText>
          {!health && !healthError ? <ActivityIndicator color={colors.moss} /> : null}
          {health ? (
            <View style={styles.row}>
              <View style={[styles.dot, { backgroundColor: health.database === 'up' ? colors.moss : colors.ember }]} />
              <AppText>
                API {health.status === 'ok' ? tr('conectado', 'connected') : tr('con problemas', 'having problems')} {tr(' · base de datos', ' · database')}{' '}
                {health.database === 'up' ? tr('activa', 'up') : tr('caída', 'down')}
              </AppText>
            </View>
          ) : null}
          {healthError ? (
            <View style={styles.row}>
              <View style={[styles.dot, { backgroundColor: colors.berry }]} />
              <AppText style={styles.flex}>{healthError}</AppText>
            </View>
          ) : null}
          <Button label={tr('Volver a comprobar', 'Check again')} variant="ghost" onPress={check} />
        </Card>
      ) : null}

      <Button label={tr('Cerrar sesión', 'Sign out')} variant="danger" onPress={confirmSignOut} loading={signingOut} />

      <View style={styles.legal}>
        <Pressable onPress={() => void Linking.openURL(`${API_URL}/privacidad`)} accessibilityRole="link">
          <AppText variant="small" color={colors.moss}>
            {tr('Política de privacidad', 'Privacy policy')}</AppText>
        </Pressable>
        <Pressable onPress={confirmDelete} accessibilityRole="button" disabled={deleting}>
          <AppText variant="small" color={colors.berry}>
            {deleting ? tr('Borrando…', 'Deleting…') : tr('Borrar mi cuenta', 'Delete my account')}
          </AppText>
        </Pressable>
      </View>
    </Screen>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggle}>
      <AppText style={styles.flex}>{label}</AppText>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.fern, false: colors.parchmentDeep }}
        thumbColor={value ? colors.moss : colors.vellum}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  legal: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: space.md },
  dot: { width: 12, height: 12, borderRadius: 6 },
  flex: { flex: 1 },
  place: {
    paddingVertical: 10,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  placePressed: { backgroundColor: colors.parchmentDeep },
  hours: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  hour: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.vellum,
  },
  hourActive: { backgroundColor: colors.moss, borderColor: colors.moss },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 4 },
});
