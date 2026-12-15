import { tr } from '@hdp/shared';
import { DIFFICULTY_LEVELS, labelOf, PLANT_CATEGORIES, type SpeciesDetail } from '@hdp/shared';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { SproutIcon } from '@/components/icons';
import { SpeciesProfileView, Tag } from '@/components/SpeciesProfileView';
import { VineDivider } from '@/components/VineDivider';
import { getSpeciesDetail } from '@/lib/species';
import { colors, radius, space } from '@/theme/tokens';

const POLL_MS = 3000;
const MAX_WAIT_MS = 4 * 60 * 1000;

/** Ficha Info de una especie. Si aún no existe, espera mientras la IA la escribe. */
export default function SpeciesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [detail, setDetail] = useState<SpeciesDetail | null>(null);
  const [error, setError] = useState('');
  const startedAt = useRef(Date.now());

  const load = useCallback(
    async (retry = false) => {
      try {
        setDetail(await getSpeciesDetail(id, retry));
        setError('');
      } catch (err) {
        setError(err instanceof Error ? err.message : tr('No se pudo cargar la ficha', 'Couldn\'t load the profile'));
      }
    },
    [id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Mientras se genera, pregunta cada 3 s (hasta 4 min).
  useEffect(() => {
    if (detail?.profileStatus !== 'generating') return;
    if (Date.now() - startedAt.current > MAX_WAIT_MS) {
      setError(tr('La ficha está tardando más de lo normal. Vuelve en un rato.', 'The profile is taking longer than usual. Come back in a while.'));
      return;
    }
    const t = setTimeout(() => void load(), POLL_MS);
    return () => clearTimeout(t);
  }, [detail, load]);

  if (!detail) {
    return (
      <View style={styles.center}>
        {error ? (
          <>
            <AppText color={colors.berry} center>
              {error}
            </AppText>
            <Button label={tr('Reintentar', 'Retry')} onPress={() => load()} />
          </>
        ) : (
          <ActivityIndicator color={colors.moss} size="large" />
        )}
      </View>
    );
  }

  const { species, profile } = detail;
  const title = species.commonName ?? species.scientificName;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: '' }} />

      {species.imageUrl ? (
        <View>
          <Image source={{ uri: species.imageUrl }} style={styles.hero} contentFit="cover" transition={250} />
          <AppText variant="small" color={colors.barkSoft} style={styles.credit}>
            {tr('Foto: Wikipedia / Pl@ntNet', 'Photo: Wikipedia / Pl@ntNet')}</AppText>
        </View>
      ) : (
        <View style={[styles.hero, styles.heroEmpty]}>
          <SproutIcon color={colors.fern} size={64} />
        </View>
      )}

      <View style={styles.titleBlock}>
        <AppText variant="hero" color={colors.mossDeep}>
          {title}
        </AppText>
        <AppText variant="quote" color={colors.barkSoft}>
          {species.scientificName}
          {species.family ? ` · ${species.family}` : ''}
        </AppText>
        {species.commonNames.length > 1 ? (
          <AppText variant="small" color={colors.barkSoft}>
            {tr('También: ', 'Also: ')}{species.commonNames.slice(1).join(', ')}
          </AppText>
        ) : null}
        <View style={styles.tags}>
          {species.category ? <Tag text={labelOf(PLANT_CATEGORIES, species.category)} /> : null}
          {profile ? (
            <Tag text={tr(`Cuidado ${labelOf(DIFFICULTY_LEVELS, profile.difficulty).toLowerCase()}`, `${labelOf(DIFFICULTY_LEVELS, profile.difficulty)} care`)} strong />
          ) : null}
        </View>
        <VineDivider />
      </View>

      <Button
        label={detail.profileStatus === 'ready' ? tr('Añadir a mi jardín', 'Add to my garden') : tr('Añadir a mi jardín (esperando la ficha…)', 'Add to my garden (waiting for the profile…)')}
        disabled={detail.profileStatus !== 'ready'}
        onPress={() =>
          router.push({ pathname: '/plant-setup/[speciesId]', params: { speciesId: species.id, name: title } })
        }
      />
      <Button
        label={tr('Criarla desde semilla o esqueje', 'Grow it from seed or a cutting')}
        variant="outline"
        onPress={() => router.push({ pathname: '/crianza/nueva', params: { speciesId: species.id, name: title } })}
      />

      {detail.profileStatus === 'generating' ? (
        <Card style={styles.generating}>
          <ActivityIndicator color={colors.moss} />
          <AppText variant="heading" color={colors.mossDeep} center>
            {tr('El herbolario está escribiendo la ficha…', 'The herbalist is writing the profile…')}</AppText>
          <AppText color={colors.barkSoft} center>
            {tr('La primera vez que alguien abre una especie se prepara su ficha completa. Tarda alrededor de un minuto y queda guardada para siempre.', 'The first time anyone opens a species, its full profile is prepared. It takes about a minute and is saved for good.')}</AppText>
        </Card>
      ) : null}

      {detail.profileStatus === 'failed' || detail.profileStatus === 'unavailable' ? (
        <Card>
          <EmptyState title={tr('Ficha no disponible', 'Profile unavailable')} message={detail.message ?? tr('No se pudo preparar la ficha.', 'Couldn\'t prepare the profile.')} />
          {detail.profileStatus === 'failed' ? <Button label={tr('Reintentar', 'Retry')} onPress={() => load(true)} /> : null}
        </Card>
      ) : null}

      {error ? <AppText color={colors.berry}>{error}</AppText> : null}

      {profile ? <SpeciesProfileView profile={profile} speciesId={species.id} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.parchment },
  content: { padding: space.lg, paddingBottom: space.xxl, gap: space.md },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    padding: space.lg,
    backgroundColor: colors.parchment,
  },
  hero: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg, backgroundColor: colors.parchmentDeep },
  heroEmpty: { alignItems: 'center', justifyContent: 'center' },
  credit: { textAlign: 'right', marginTop: 4, fontSize: 11 },
  titleBlock: { gap: 2 },
  tags: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap', marginTop: space.sm },
  generating: { alignItems: 'center', gap: space.sm, paddingVertical: space.lg },
});
