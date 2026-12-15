import { tr } from '@hdp/shared';
import type { PlantCategory, SpeciesSummary } from '@hdp/shared';
import { labelOf, PLANT_CATEGORIES } from '@hdp/shared';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { resolveSpecies, searchSpecies } from '@/lib/species';
import { useOpenSpecies } from '@/lib/useOpenSpecies';
import { colors, radius, space } from '@/theme/tokens';
import { AppText } from './AppText';
import { CategoryGrid } from './CategoryGrid';
import { SearchField } from './SearchField';
import { SpeciesCard } from './SpeciesCard';

/**
 * Buscador compartido por "Añadir planta" y "Buscar":
 * categorías, búsqueda por nombre y acceso a identificar con fotos.
 */
type Props = {
  /** Si se pasa, al tocar una especie se llama aquí (con su id guardado) en vez de abrir su ficha */
  onPick?: (species: SpeciesSummary, id: string) => void;
  /** Mostrar el botón de identificar con fotos (por defecto sí) */
  showIdentify?: boolean;
};

export function PlantFinder({ onPick, showIdentify = true }: Props = {}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PlantCategory | null>(null);
  const [results, setResults] = useState<SpeciesSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { open: openSpecies, opening: openingSpecies } = useOpenSpecies();
  const [picking, setPicking] = useState<string | null>(null);
  const opening = onPick ? picking : openingSpecies;
  const open = async (s: SpeciesSummary) => {
    if (!onPick) return openSpecies(s);
    if (picking) return;
    setPicking(s.scientificName);
    try {
      onPick(s, await resolveSpecies(s));
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('No se pudo elegir la planta', 'Couldn\'t choose the plant'));
    } finally {
      setPicking(null);
    }
  };
  const requestId = useRef(0);

  // Busca 400 ms después de dejar de escribir; ignora respuestas de búsquedas antiguas.
  useEffect(() => {
    const text = query.trim();
    if (text.length < 2 && !category) {
      setResults([]);
      setError('');
      setLoading(false);
      return;
    }
    const id = ++requestId.current;
    setLoading(true);
    const timer = setTimeout(
      async () => {
        try {
          const list = await searchSpecies({ q: text.length >= 2 ? text : undefined, category: category ?? undefined });
          if (id === requestId.current) {
            setResults(list);
            setError('');
          }
        } catch (err) {
          if (id === requestId.current) setError(err instanceof Error ? err.message : tr('Error al buscar', 'Search error'));
        } finally {
          if (id === requestId.current) setLoading(false);
        }
      },
      text.length >= 2 ? 400 : 0,
    );
    return () => clearTimeout(timer);
  }, [query, category]);

  const textSearch = query.trim().length >= 2;
  const searching = textSearch || !!category;

  // Al escribir se busca en todas las familias; al elegir familia se borra el texto.
  const onChangeText = (text: string) => {
    setQuery(text);
    if (category) setCategory(null);
  };
  const onSelectCategory = (c: PlantCategory) => {
    setQuery('');
    setCategory(c === category ? null : c);
  };

  return (
    <View style={styles.wrap}>
      <SearchField value={query} onChangeText={onChangeText} />

      {showIdentify ? (
      <Pressable
        onPress={() => router.push('/identify')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.identify, pressed && styles.identifyPressed]}
      >
        <AppText variant="bodyStrong" color={colors.vellum}>
          {tr('Identificar con fotos', 'Identify with photos')}</AppText>
        <AppText variant="small" color={colors.parchmentDeep}>
          {tr('Haz 3 fotos: planta entera, hoja de cerca y flor o tallo', 'Take 3 photos: whole plant, leaf close-up and flower or stem')}</AppText>
      </Pressable>
      ) : null}

      {!textSearch ? (
        <>
          <AppText variant="heading" color={colors.mossDeep}>
            {tr('Por familia', 'By family')}</AppText>
          <CategoryGrid selected={category} onSelect={onSelectCategory} />
        </>
      ) : null}

      {searching ? (
        <View style={styles.results}>
          <View style={styles.resultsHeader}>
            <AppText variant="heading" color={colors.mossDeep}>
              {category && !textSearch ? labelOf(PLANT_CATEGORIES, category) : tr('Resultados', 'Results')}
            </AppText>
            {loading ? <ActivityIndicator color={colors.moss} /> : null}
          </View>

          {error ? <AppText color={colors.berry}>{error}</AppText> : null}

          {!loading && !error && results.length === 0 ? (
            <AppText color={colors.barkSoft}>
              {tr('No encontramos esa planta. Prueba con el nombre científico o identifícala con fotos.', 'We couldn\'t find that plant. Try the scientific name or identify it with photos.')}</AppText>
          ) : null}

          {results.map((s) => (
            <SpeciesCard
              key={s.scientificName}
              species={s}
              loading={opening === s.scientificName}
              onPress={() => open(s)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  identify: {
    backgroundColor: colors.moss,
    borderRadius: radius.md,
    padding: space.md,
    gap: 2,
    borderWidth: 2,
    borderColor: colors.goldSoft,
  },
  identifyPressed: { backgroundColor: colors.mossDeep },
  results: { gap: space.sm },
  resultsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
