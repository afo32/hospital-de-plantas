import { tr } from '@hdp/shared';
import { gardenLabel, type PlantSummary, type Reminders, type Task, type TodayResponse, type Weather } from '@hdp/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { ActionSheet } from '@/components/ActionSheet';
import { LanguageButton } from '@/components/LanguageButton';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Fab } from '@/components/Fab';
import { PlantCard } from '@/components/PlantCard';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { SnoozeSheet } from '@/components/SnoozeSheet';
import { TaskRow } from '@/components/TaskRow';
import { VineDivider } from '@/components/VineDivider';
import { WeatherStrip } from '@/components/WeatherStrip';
import { onGardenChanged } from '@/lib/events';
import { completeAll, completeTask, getPlants, getReminders, getToday, snoozeWatering, undoTask } from '@/lib/garden';
import { registerPushToken } from '@/lib/push';
import { ensureNotificationPermission, syncReminders } from '@/lib/notifications';
import { flushQueue, pendingCount, QueuedOffline } from '@/lib/offline';
import { getWeather } from '@/lib/weather';
import { colors, space } from '@/theme/tokens';
import { SafeAreaView } from 'react-native-safe-area-context';

const GARDEN_TABS = [
  { value: 'today', get label() { return tr('Hoy', 'Today'); } },
  { value: 'plants', get label() { return tr('Mis plantas', 'My plants'); } },
] as const;
type GardenTab = (typeof GARDEN_TABS)[number]['value'];

const taskKey = (t: Task) => `${t.plantId}:${t.type}`;

export default function GardenScreen() {
  const { user, updateMe } = useAuth();
  const gardenId = user?.defaultGardenId ?? null;
  const firstName = user?.name?.split(' ')[0];
  const gardens = user?.gardens ?? [];
  const activeGarden = gardens.find((g) => g.id === gardenId) ?? null;
  const readOnly = activeGarden?.role === 'viewer';
  const [switching, setSwitching] = useState(false);

  const [tab, setTab] = useState<GardenTab>('today');
  const [today, setToday] = useState<TodayResponse | null>(null);
  const [plants, setPlants] = useState<PlantSummary[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [completingAll, setCompletingAll] = useState(false);
  const [snoozeFor, setSnoozeFor] = useState<Task | null>(null);
  const [offline, setOffline] = useState(false);
  const [pending, setPending] = useState(0);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [alerts, setAlerts] = useState<Reminders['alerts']>([]);
  const [notifAsk, setNotifAsk] = useState(false);

  const load = useCallback(async () => {
    if (!gardenId) return;
    try {
      await flushQueue();
      const [t, p] = await Promise.all([getToday(gardenId), getPlants(gardenId)]);
      setToday(t.data);
      setPlants(p.data);
      setOffline(t.offline || p.offline);
      setError('');
      setPending(await pendingCount());
      if (!t.offline) {
        // Extras: tiempo, alertas de hoy y reprogramar avisos. Si fallan, no pasa nada.
        getWeather()
          .then((w) => setWeather(w.data))
          .catch(() => undefined);
        getReminders(gardenId)
          .then((r) => setAlerts(r.alerts.filter((a) => a.day === t.data.today)))
          .catch(() => undefined);
        void syncReminders().catch(() => undefined);
        if (Platform.OS !== 'web') ensureNotificationPermission(false).then((ok) => setNotifAsk(!ok));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('No se pudo cargar tu jardín', 'Couldn\'t load your garden'));
    }
  }, [gardenId]);

  // Recarga cada vez que vuelves a esta pantalla (p. ej. después de añadir una planta).
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Y cuando llega un aviso de que alguien del jardín ha hecho algo.
  useEffect(() => onGardenChanged(() => void load()), [load]);

  const switchGarden = async (id: string) => {
    if (id === gardenId) return;
    setToday(null);
    setPlants(null);
    setAlerts([]);
    try {
      await updateMe({ activeGardenId: id });
    } catch (err) {
      Alert.alert(tr('No se pudo cambiar de jardín', 'Couldn\'t switch garden'), err instanceof Error ? err.message : tr('Inténtalo de nuevo.', 'Try again.'));
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  /** Cambio local inmediato cuando no hay red (la acción queda en la cola). */
  const applyOffline = (t: Task, change: 'toggle' | 'snooze') => {
    setToday(
      (prev) =>
        prev && {
          ...prev,
          tasks:
            change === 'snooze'
              ? prev.tasks.filter((x) => taskKey(x) !== taskKey(t))
              : prev.tasks.map((x) => (taskKey(x) === taskKey(t) ? { ...x, done: !x.done, doneBy: null } : x)),
        },
    );
    setOffline(true);
    setPending((n) => n + 1);
  };

  const withBusy = async (key: string, action: () => Promise<unknown>, onQueued?: () => void) => {
    setBusy((b) => new Set(b).add(key));
    try {
      await action();
      await load();
    } catch (err) {
      if (err instanceof QueuedOffline) onQueued?.();
      else Alert.alert(tr('No se pudo guardar', 'Couldn\'t save'), err instanceof Error ? err.message : tr('Inténtalo de nuevo.', 'Try again.'));
    } finally {
      setBusy((b) => {
        const n = new Set(b);
        n.delete(key);
        return n;
      });
    }
  };

  const toggle = (t: Task) =>
    readOnly
      ? Alert.alert(tr('Solo puedes mirar', 'View only'), tr('En este jardín no puedes marcar tareas. Pide al dueño que te dé permiso para cuidar.', 'You can\'t tick tasks in this garden. Ask the owner for permission to care for it.'))
      : withBusy(
      taskKey(t),
      () => (t.done ? undoTask(t.plantId, t.type) : completeTask(t.plantId, t.type)),
      () => applyOffline(t, 'toggle'),
    );

  const snooze = (days: number) => {
    const t = snoozeFor;
    setSnoozeFor(null);
    if (t)
      void withBusy(
        taskKey(t),
        () => snoozeWatering(t.plantId, days),
        () => applyOffline(t, 'snooze'),
      );
  };

  const askNotifications = async () => {
    const ok = await ensureNotificationPermission(true);
    setNotifAsk(!ok);
    if (ok) {
      await syncReminders().catch(() => undefined);
      void registerPushToken();
    }
  };

  const doCompleteAll = async () => {
    if (!gardenId) return;
    setCompletingAll(true);
    try {
      await completeAll(gardenId);
      await load();
    } catch (err) {
      Alert.alert(tr('No se pudo completar', 'Couldn\'t complete'), err instanceof Error ? err.message : tr('Inténtalo de nuevo.', 'Try again.'));
    } finally {
      setCompletingAll(false);
    }
  };

  const tasks = today?.tasks ?? [];
  const late = tasks.filter((t) => !t.done && t.daysLate > 0);
  const now = tasks.filter((t) => t.daysLate === 0 || t.done);
  const upcoming = tasks.filter((t) => !t.done && t.daysLate < 0);
  const pendingNow = late.length + now.filter((t) => !t.done).length;

  const renderGroup = (title: string, list: Task[], tint?: string) =>
    list.length ? (
      <View style={styles.group}>
        <AppText variant="heading" color={tint ?? colors.mossDeep}>
          {title}
        </AppText>
        {list.map((t) => (
          <TaskRow
            key={taskKey(t)}
            task={t}
            today={today!.today}
            busy={busy.has(taskKey(t))}
            onToggle={() => toggle(t)}
            onSnooze={t.type === 'water' && !readOnly ? () => setSnoozeFor(t) : undefined}
            onOpen={() => router.push({ pathname: '/plant/[id]', params: { id: t.plantId } })}
          />
        ))}
      </View>
    ) : null;

  const loading = !today && !error;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <AppText variant="title" color={colors.mossDeep} style={styles.title}>
            {activeGarden ? gardenLabel(activeGarden) : tr('Mi jardín', 'My garden')}
          </AppText>
          <LanguageButton />
        </View>
        <AppText variant="quote" color={colors.barkSoft}>
          {firstName ? tr(`Hola, ${firstName}. Cada hoja a su tiempo`, `Hi, ${firstName}. Every leaf in its own time`) : tr('Cada hoja a su tiempo', 'Every leaf in its own time')}
        </AppText>
        <View style={styles.gardenRow}>
          {gardens.length > 1 ? (
            <Pressable onPress={() => setSwitching(true)} hitSlop={8} accessibilityRole="button">
              <AppText variant="label" color={colors.moss}>
                {tr('🌿 Cambiar de jardín ▾', '🌿 Switch garden ▾')}</AppText>
            </Pressable>
          ) : (
            <View />
          )}
          {gardenId ? (
            <Pressable
              onPress={() => router.push({ pathname: '/gardens/[id]', params: { id: gardenId } })}
              hitSlop={8}
              accessibilityRole="button"
            >
              <AppText variant="label" color={colors.moss}>
                👥 {activeGarden?.role === 'owner' ? tr('Compartir', 'Share') : tr('Personas y actividad', 'People and activity')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
        <VineDivider />
      </View>
      <SegmentedTabs options={GARDEN_TABS} value={tab} onChange={setTab} />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.moss} />}
      >
        {offline ? (
          <Banner tone="warning" title={tr('Sin conexión', 'Offline')}>
            <AppText variant="small" color={colors.berry}>
              {tr('Estás viendo los últimos datos guardados.', 'You\'re viewing the last saved data.')}{pending
                ? tr(` ${pending} ${pending === 1 ? 'cambio se enviará' : 'cambios se enviarán'} al volver la red.`, ` ${pending} ${pending === 1 ? 'change will be sent' : 'changes will be sent'} when you're back online.`)
                : ''}
            </AppText>
          </Banner>
        ) : null}

        {readOnly ? (
          <Banner title={tr('Solo puedes mirar este jardín', 'You can only view this garden')}>
            <AppText variant="small">
              {tr('Ves sus plantas y cuidados, pero no puedes marcar tareas ni añadir plantas.', 'You see its plants and care, but you can\'t tick tasks or add plants.')}</AppText>
          </Banner>
        ) : null}

        {alerts.map((a) => (
          <Banner key={a.body} tone="warning" title={a.title}>
            <AppText color={colors.berry}>{a.body}</AppText>
          </Banner>
        ))}

        {weather && tab === 'today' ? <WeatherStrip weather={weather} /> : null}

        {today && !offline && user && user.lat == null && plants?.length ? (
          <Banner title={tr('¿Dónde viven tus plantas?', 'Where do your plants live?')}>
            <AppText>{tr('Indica tu ubicación para saber si pueden estar fuera y avisarte de heladas.', 'Set your location so we can tell you if they can go outside and warn you about frost.')}</AppText>
            <Button label={tr('Indicar ubicación', 'Set location')} variant="outline" onPress={() => router.push('/profile')} />
          </Banner>
        ) : null}

        {notifAsk && plants?.length ? (
          <Banner title={tr('Activa los avisos', 'Turn on reminders')}>
            <AppText>{tr('Te avisaremos el día que toque regar, abonar o trasplantar, y si va a helar.', 'We\'ll remind you on the day to water, fertilize or repot, and if there\'s going to be frost.')}</AppText>
            <Button label={tr('Activar avisos', 'Turn on reminders')} variant="outline" onPress={askNotifications} />
          </Banner>
        ) : null}

        {loading ? <ActivityIndicator color={colors.moss} style={styles.loader} /> : null}
        {error ? (
          <View style={styles.group}>
            <AppText color={colors.berry} center>
              {error}
            </AppText>
            <Button label={tr('Reintentar', 'Retry')} variant="outline" onPress={load} />
          </View>
        ) : null}

        {tab === 'today' && today ? (
          tasks.length === 0 ? (
            <EmptyState
              title={plants?.length ? tr('Todo en orden', 'All good') : tr('Nada que regar hoy', 'Nothing to water today')}
              message={
                plants?.length
                  ? tr('No hay nada que hacer en los próximos 7 días. Disfruta del jardín.', 'Nothing to do in the next 7 days. Enjoy the garden.')
                  : tr('Cuando añadas plantas, aquí verás lo que toca regar hoy y en los próximos días.', 'Once you add plants, you\'ll see here what needs watering today and in the coming days.')
              }
            />
          ) : (
            <>
              {renderGroup(tr('Atrasadas', 'Overdue'), late, colors.berry)}
              {renderGroup(tr('Hoy', 'Today'), now)}
              {renderGroup(tr('Próximamente', 'Coming up'), upcoming)}
              {pendingNow > 1 && !readOnly ? (
                <Button label={tr(`Completar todo (${pendingNow})`, `Complete all (${pendingNow})`)} onPress={doCompleteAll} loading={completingAll} />
              ) : null}
            </>
          )
        ) : null}

        {tab === 'plants' && plants ? (
          plants.length === 0 ? (
            <EmptyState title={tr('Tu jardín está esperando', 'Your garden is waiting')} message={tr('Pulsa el botón + para añadir tu primera planta.', 'Tap the + button to add your first plant.')} />
          ) : (
            <View style={styles.grid}>
              {plants.map((p) => (
                <View key={p.id} style={styles.cell}>
                  <PlantCard plant={p} onPress={() => router.push({ pathname: '/plant/[id]', params: { id: p.id } })} />
                </View>
              ))}
            </View>
          )
        ) : null}
      </ScrollView>

      {readOnly ? null : <Fab onPress={() => router.push('/add')} />}
      <ActionSheet
        visible={switching}
        title={tr('Tus jardines', 'Your gardens')}
        onClose={() => setSwitching(false)}
        actions={[
          ...gardens.map((g) => ({
            label: `${g.id === gardenId ? '✓ ' : ''}${gardenLabel(g)}${g.role === 'viewer' ? tr(' · solo mirar', ' · view only') : ''}`,
            onPress: () => void switchGarden(g.id),
          })),
          { label: tr('⚙ Gestionar jardines', '⚙ Manage gardens'), onPress: () => router.push('/gardens') },
        ]}
      />
      <SnoozeSheet plantName={snoozeFor?.plantName ?? null} onPick={snooze} onClose={() => setSnoozeFor(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.parchment },
  header: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  title: { flex: 1 },
  gardenRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.xs },
  content: { padding: space.lg, paddingBottom: 120, gap: space.lg },
  loader: { marginTop: space.xl },
  group: { gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -space.xs },
  cell: { width: '50%', padding: space.xs },
});
