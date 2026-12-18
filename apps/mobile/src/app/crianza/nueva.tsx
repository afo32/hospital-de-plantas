import { loc } from '@hdp/shared';
import { tr } from '@hdp/shared';
import {
  DIFFICULTY_LABELS,
  type GuideStatus,
  PROPAGATION_METHODS,
  type PropagationMethod,
} from '@hdp/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ChipGroup } from '@/components/ChipGroup';
import { Chip } from '@/components/Chip';
import { OptionList } from '@/components/OptionList';
import { PlantFinder } from '@/components/PlantFinder';
import { EMPTY_RUNNING, type RunningState, StageFinder } from '@/components/StageFinder';
import { TextField } from '@/components/TextField';
import { WaitingCard } from '@/components/WaitingCard';
import { addDays, monthsText } from '@/lib/dates';
import { localToday } from '@/lib/garden';
import { createPropagation, getGuide } from '@/lib/propagation';
import { colors, space } from '@/theme/tokens';

const COUNT_LABEL: Record<PropagationMethod, string> = {
  get seed() { return tr('¿Cuántas semillas siembras?', 'How many seeds are you sowing?'); },
  get cutting() { return tr('¿Cuántos esquejes pones?', 'How many cuttings are you taking?'); },
  get division() { return tr('¿En cuántas partes la divides?', 'How many pieces are you dividing it into?'); },
  get layering() { return tr('¿Cuántos acodos haces?', 'How many layers are you making?'); },
};

const STARTS = [
  { value: '0', get label() { return tr('Hoy', 'Today'); } },
  { value: '1', get label() { return tr('Ayer', 'Yesterday'); } },
  { value: '3', get label() { return tr('Hace 3 días', '3 days ago'); } },
  { value: '7', get label() { return tr('Hace una semana', 'A week ago'); } },
] as const;

const PHASE = [
  { value: 'new', get label() { return tr('🌱 Empiezo ahora', '🌱 Starting now'); } },
  { value: 'running', get label() { return tr('🌿 Ya la tengo en marcha', '🌿 Already under way'); } },
] as const;

const WRITING = () => [
  tr('El viverista está afilando el lápiz…', 'The grower is sharpening the pencil…'),
  tr('Buscando la temperatura justa para germinar…', 'Finding the right germination temperature…'),
  tr('Contando días de cada etapa…', 'Counting the days for each stage…'),
  tr('Apuntando los errores típicos para que no te pasen…', 'Noting the usual mistakes so they don\'t happen to you…'),
];

type Pick = { id: string; name: string };

/** Empezar una crianza: elegir planta, método y detalles. */
export default function NewPropagationScreen() {
  const params = useLocalSearchParams<{ speciesId?: string; name?: string; running?: string }>();
  const { user } = useAuth();
  const [species, setSpecies] = useState<Pick | null>(params.speciesId ? { id: params.speciesId, name: params.name ?? tr('Tu planta', 'Your plant') } : null);
  const [method, setMethod] = useState<PropagationMethod | null>(null);
  const [guide, setGuide] = useState<GuideStatus | null>(null);
  const [step, setStep] = useState<'species' | 'method' | 'details'>(params.speciesId ? 'method' : 'species');
  const [name, setName] = useState('');
  const [count, setCount] = useState('');
  const [start, setStart] = useState<(typeof STARTS)[number]['value']>('0');
  const [phase, setPhase] = useState<(typeof PHASE)[number]['value']>(params.running === '1' ? 'running' : 'new');
  const [running, setRunning] = useState<RunningState>(EMPTY_RUNNING);
  const [saving, setSaving] = useState(false);
  const poll = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (poll.current) clearTimeout(poll.current);
  }, []);

  const fetchGuide = async (m: PropagationMethod, retry = false, tries = 0) => {
    if (!species) return;
    try {
      const g = await getGuide(species.id, m, retry);
      setGuide(g);
      if (g.status === 'generating' && tries < 75) {
        poll.current = setTimeout(() => void fetchGuide(m, false, tries + 1), 4000);
      }
    } catch (err) {
      setGuide({
        speciesId: species.id,
        method: m,
        status: 'failed',
        guide: null,
        message: err instanceof Error ? err.message : tr('No se pudo cargar la guía.', 'Couldn\'t load the guide.'),
      });
    }
  };

  const chooseMethod = (m: PropagationMethod) => {
    if (poll.current) clearTimeout(poll.current);
    setMethod(m);
    setGuide(null);
    void fetchGuide(m);
  };

  const g = guide?.status === 'ready' ? guide.guide : null;
  const month = new Date().getMonth() + 1;
  const southern = (user?.lat ?? 40) < 0;
  const northMonth = southern ? ((month + 5) % 12) + 1 : month;
  const outOfSeason = !!g && g.bestMonths.length > 0 && !g.bestMonths.includes(northMonth);
  const bestMonths = g ? (southern ? g.bestMonths.map((m) => ((m + 5) % 12) + 1).sort((a, b) => a - b) : g.bestMonths) : [];

  // Ya en marcha: calculamos cuándo empezó sumando lo que suelen durar las etapas anteriores.
  const isRunning = phase === 'running';
  const priorDays =
    g && running.stageIndex != null
      ? g.stages.slice(0, running.stageIndex).reduce((sum, s) => sum + Math.round((s.minDays + s.maxDays) / 2), 0)
      : 0;
  const runningStartAgo = priorDays + running.stageDays;

  const create = async () => {
    const gardenId = user?.defaultGardenId;
    if (!gardenId || !species || !method) return;
    if (isRunning && running.stageIndex == null) {
      Alert.alert(tr('Falta la etapa', 'Stage missing'), tr('Elige en qué etapa está, o averígualo con fotos.', 'Choose which stage it is at, or find out with photos.'));
      return;
    }
    const n = Number(count);
    const today = localToday();
    setSaving(true);
    try {
      const d = await createPropagation(
        gardenId,
        {
          speciesId: species.id,
          method,
          name: name.trim() || undefined,
          count: Number.isInteger(n) && n > 0 ? n : 1,
          ...(isRunning
            ? {
                startDay: addDays(today, -runningStartAgo),
                stageIndex: running.stageIndex ?? 0,
                stageStartDay: addDays(today, -running.stageDays),
                note: running.note,
              }
            : { startDay: addDays(today, -Number(start)) }),
        },
        isRunning ? running.photos : [],
      );
      router.replace({ pathname: '/crianza/[id]', params: { id: d.propagation.id } });
    } catch (err) {
      Alert.alert(tr('No se pudo empezar', 'Couldn\'t start'), err instanceof Error ? err.message : tr('Inténtalo de nuevo.', 'Try again.'));
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: tr('Nueva crianza', 'New propagation') }} />

      {step === 'species' ? (
        <>
          <AppText color={colors.barkSoft}>{tr('¿Qué planta quieres criar?', 'Which plant do you want to propagate?')}</AppText>
          <PlantFinder
            showIdentify={false}
            onPick={(s, id) => {
              setSpecies({ id, name: s.commonName ?? s.scientificName });
              setStep('method');
            }}
          />
        </>
      ) : null}

      {step === 'method' && species ? (
        <>
          <AppText variant="title" color={colors.mossDeep}>
            {species.name}
          </AppText>
          <AppText color={colors.barkSoft}>{tr('¿Cómo la vas a multiplicar?', 'How are you going to propagate it?')}</AppText>
          <OptionList
            options={PROPAGATION_METHODS}
            value={method}
            onChange={(v) => chooseMethod(v as PropagationMethod)}
          />

          {method && (!guide || guide.status === 'generating') ? (
            <WaitingCard title={tr('Preparando la guía paso a paso', 'Preparing the step-by-step guide')} messages={WRITING()} />
          ) : null}

          {guide && (guide.status === 'failed' || guide.status === 'unavailable') ? (
            <Banner tone="warning" title={tr('No se pudo preparar la guía', 'Couldn\'t prepare the guide')}>
              <AppText variant="small" color={colors.berry}>
                {guide.message}
              </AppText>
              {guide.status === 'failed' ? (
                <Button label={tr('Reintentar', 'Retry')} variant="outline" onPress={() => method && void fetchGuide(method, true)} />
              ) : null}
            </Banner>
          ) : null}

          {g ? (
            <Card style={styles.card}>
              {!g.suitable ? (
                <Banner tone="warning" title={tr('No es el mejor método para esta planta', 'Not the best method for this plant')}>
                  <AppText variant="small" color={colors.berry}>
                    {g.suitabilityNote}
                  </AppText>
                </Banner>
              ) : (
                <AppText>{g.suitabilityNote}</AppText>
              )}
              <View style={styles.chips}>
                <Chip label={tr(`Dificultad: ${DIFFICULTY_LABELS[g.difficulty].toLowerCase()}`, `Difficulty: ${DIFFICULTY_LABELS[g.difficulty].toLowerCase()}`)} tone="gold" />
                <Chip label={g.successRate} tone="moss" />
              </View>
              {bestMonths.length ? (
                <AppText variant="small" color={colors.barkSoft}>
                  {tr('Mejor época para empezar: ', 'Best time to start: ')}{monthsText(bestMonths)}.
                </AppText>
              ) : null}
              {outOfSeason ? (
                <AppText variant="small" color={colors.berry}>
                  {tr('Ahora no es su mejor época: puedes empezar igual, pero tardará más o saldrán menos.', 'It\'s not the best season right now: you can still start, but it will take longer or fewer will take.')}</AppText>
              ) : null}
              <AppText variant="label" color={colors.gold}>
                {tr('ETAPAS', 'STAGES')}
              </AppText>
              {g.stages.map((s, i) => (
                <AppText key={s.title} variant="small">
                  {i + 1}. {s.title}
                  <AppText variant="small" color={colors.barkSoft}>
                    {' '}
                    · {s.minDays === s.maxDays ? tr(`${s.maxDays} días`, `${s.maxDays} days`) : tr(`${s.minDays}–${s.maxDays} días`, `${s.minDays}–${s.maxDays} days`)}
                  </AppText>
                </AppText>
              ))}
              <AppText variant="label" color={colors.gold}>
                {tr('QUÉ NECESITAS', 'WHAT YOU NEED')}</AppText>
              {g.materials.map((m) => (
                <AppText key={m} variant="small">
                  · {m}
                </AppText>
              ))}
              <Button label={tr('Empezar con esta guía', 'Start with this guide')} onPress={() => setStep('details')} />
            </Card>
          ) : null}

          {!params.speciesId ? (
            <Button label={tr('Elegir otra planta', 'Choose another plant')} variant="ghost" onPress={() => setStep('species')} />
          ) : null}
        </>
      ) : null}

      {step === 'details' && species && method ? (
        <>
          <AppText variant="title" color={colors.mossDeep}>
            {tr('Últimos detalles', 'Final details')}</AppText>
          <AppText variant="label" color={colors.gold}>
            {tr('¿EN QUÉ PUNTO ESTÁ?', 'WHERE ARE YOU WITH IT?')}
          </AppText>
          <ChipGroup options={PHASE} value={phase} onChange={setPhase} />
          {isRunning && g ? (
            <StageFinder
              speciesId={species.id}
              method={method}
              guide={g}
              value={running}
              onChange={setRunning}
              onCount={(n) => setCount(String(n))}
            />
          ) : null}
          <TextField
            label={isRunning ? tr('¿Cuántas tienes ahora?', 'How many do you have now?') : COUNT_LABEL[method]}
            keyboardType="number-pad"
            value={count}
            onChangeText={setCount}
            placeholder={method === 'seed' ? '12' : '3'}
          />
          <TextField
            label={tr('Nombre (opcional)', 'Name (optional)')}
            value={name}
            onChangeText={setName}
            maxLength={50}
            placeholder={`${species.name} (${loc(PROPAGATION_METHODS.find((m) => m.value === method)!).toLowerCase()})`}
          />
          {isRunning ? (
            running.stageIndex != null && runningStartAgo > 0 ? (
              <AppText variant="small" color={colors.barkSoft}>
                {tr(
                  `Calculamos que empezaste hace unos ${runningStartAgo} días. Seguirás desde la etapa ${running.stageIndex + 1}, con sus tareas y avisos.`,
                  `We estimate you started about ${runningStartAgo} days ago. You'll carry on from stage ${running.stageIndex + 1}, with its tasks and reminders.`,
                )}
              </AppText>
            ) : null
          ) : (
            <>
              <AppText variant="label" color={colors.gold}>
                {tr('¿CUÁNDO EMPEZASTE?', 'WHEN DID YOU START?')}</AppText>
              <ChipGroup options={STARTS} value={start} onChange={setStart} />
            </>
          )}
          <Button
            label={isRunning ? tr('Añadir a Crianza', 'Add to Propagation') : tr('Empezar la crianza', 'Start propagation')}
            onPress={create}
            loading={saving}
          />
          <Button label={tr('Volver', 'Back')} variant="ghost" onPress={() => setStep('method')} />
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.parchment },
  content: { padding: space.lg, paddingBottom: space.xxl, gap: space.md },
  card: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
