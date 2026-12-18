import { loc } from '@hdp/shared';
import { tr } from '@hdp/shared';
import { PROPAGATION_METHODS, type PropagationSummary } from '@hdp/shared';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { Fab } from '@/components/Fab';
import { Screen } from '@/components/Screen';
import { imageSource } from '@/lib/media';
import { getPropagations } from '@/lib/propagation';
import { colors, radius, space } from '@/theme/tokens';

const methodLabel = (m: string) => (() => { const x = PROPAGATION_METHODS.find((i) => i.value === m); return x ? loc(x) : m; })();

/** Pestaña "Crianza": siembras, esquejes, divisiones y acodos en marcha. */
export default function CrianzaScreen() {
  const { user } = useAuth();
  const gardenId = user?.defaultGardenId ?? null;
  const readOnly = user?.gardens.find((g) => g.id === gardenId)?.role === 'viewer';
  const [items, setItems] = useState<PropagationSummary[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState('');
  const [showDone, setShowDone] = useState(false);

  const load = useCallback(async () => {
    if (!gardenId) return;
    try {
      const res = await getPropagations(gardenId);
      setItems(res.data);
      setOffline(res.offline);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('No se pudieron cargar tus crianzas', 'Couldn\'t load your propagations'));
    }
  }, [gardenId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const active = items?.filter((p) => p.status === 'active') ?? [];
  const finished = items?.filter((p) => p.status !== 'active') ?? [];

  return (
    <Screen
      title={tr('Crianza', 'Propagation')}
      subtitle={tr('De la semilla a la planta', 'From seed to plant')}
      floating={readOnly || offline ? null : <Fab label={tr('Nueva crianza', 'New propagation')} onPress={() => router.push('/crianza/nueva')} />}
    >
      <View style={styles.content}>
        {offline ? (
          <Banner tone="warning" title={tr('Sin conexión', 'Offline')}>
            <AppText variant="small" color={colors.berry}>
              {tr('Estás viendo los últimos datos guardados.', 'You\'re viewing the last saved data.')}</AppText>
          </Banner>
        ) : null}
        {error ? (
          <View style={styles.center}>
            <AppText color={colors.berry} center>
              {error}
            </AppText>
            <Button label={tr('Reintentar', 'Retry')} variant="outline" onPress={load} />
          </View>
        ) : !items ? (
          <ActivityIndicator color={colors.moss} />
        ) : items.length === 0 ? (
          <>
            <EmptyState
              title={tr('Aún no crías ninguna planta', 'You\'re not propagating any plants yet')}
              message={tr('Siembra semillas, enraíza esquejes, divide una mata o haz un acodo. Te guiamos etapa por etapa, con avisos, hasta que sea una planta para tu jardín.', 'Sow seeds, root cuttings, divide a clump or try layering. We guide you stage by stage, with reminders, until it\'s a plant for your garden.')}
            />
            {!readOnly ? (
              <>
                <Button label={tr('Empezar una crianza', 'Start a propagation')} onPress={() => router.push('/crianza/nueva')} />
                <Button
                  label={tr('Ya tengo esquejes o semilleros en marcha', 'I already have cuttings or seedlings going')}
                  variant="ghost"
                  onPress={() => router.push({ pathname: '/crianza/nueva', params: { running: '1' } })}
                />
              </>
            ) : null}
          </>
        ) : (
          <>
            {active.map((p) => (
              <PropagationCard key={p.id} p={p} />
            ))}
            {finished.length ? (
              <Button
                label={showDone ? tr('Ocultar terminadas', 'Hide finished') : tr(`Ver terminadas (${finished.length})`, `Show finished (${finished.length})`)}
                variant="ghost"
                onPress={() => setShowDone((v) => !v)}
              />
            ) : null}
            {showDone ? finished.map((p) => <PropagationCard key={p.id} p={p} />) : null}
          </>
        )}
      </View>
    </Screen>
  );
}

function PropagationCard({ p }: { p: PropagationSummary }) {
  const progress = p.stageCount ? (p.stageIndex + (p.status === 'active' ? 0.5 : 1)) / p.stageCount : 0;
  const late = p.status === 'active' && p.dayInStage > p.stageMaxDays && p.stageIndex < p.stageCount - 1;
  return (
    <Card
      style={styles.card}
      onPress={() => router.push({ pathname: '/crianza/[id]', params: { id: p.id } })}
      accessibilityLabel={p.name}
    >
      <View style={styles.row}>
        {p.imageUrl ? (
          <Image source={imageSource(p.imageUrl)} style={styles.thumb} contentFit="cover" />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty]} />
        )}
        <View style={styles.flex}>
          <AppText variant="bodyStrong" color={colors.mossDeep}>
            {p.name}
          </AppText>
          <AppText variant="small" color={colors.barkSoft}>
            {methodLabel(p.method)} {tr(' · día ', ' · day ')}{p.day}
            {p.successCount != null ? tr(` · ${p.successCount} de ${p.count} adelante`, ` · ${p.successCount} of ${p.count} thriving`) : ` · ${p.count}`}
          </AppText>
          <View style={styles.chips}>
            {p.status === 'done' ? <Chip label={tr('Terminada', 'Finished')} tone="moss" /> : null}
            {p.status === 'failed' ? <Chip label={tr('No salió', 'Didn\'t work out')} tone="muted" /> : null}
            {p.status === 'active' ? (
              <Chip label={tr(`Etapa ${p.stageIndex + 1} de ${p.stageCount}: ${p.stageTitle}`, `Stage ${p.stageIndex + 1} of ${p.stageCount}: ${p.stageTitle}`)} tone="gold" />
            ) : null}
            {p.dueTasks ? <Chip label={`${p.dueTasks} ${p.dueTasks === 1 ? 'tarea' : 'tareas'} hoy`} tone="water" /> : null}
            {late ? <Chip label={tr('¿Ya toca pasar de etapa?', 'Time for the next stage?')} tone="berry" /> : null}
          </View>
        </View>
      </View>
      <View style={styles.bar}>
        <View style={[styles.barFill, { width: `${Math.min(100, Math.round(progress * 100))}%` }]} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.md, paddingBottom: 100 },
  center: { alignItems: 'center', gap: space.md },
  card: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  flex: { flex: 1, gap: 4 },
  thumb: { width: 64, height: 64, borderRadius: radius.sm, backgroundColor: colors.parchmentDeep },
  thumbEmpty: { borderWidth: 1, borderColor: colors.border },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.parchmentDeep, overflow: 'hidden' },
  barFill: { height: 6, backgroundColor: colors.fern },
});
