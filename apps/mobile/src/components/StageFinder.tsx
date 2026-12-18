import {
  loc,
  PROPAGATION_METHODS,
  STAGE_CONFIDENCE_LABELS,
  tr,
  type PropagationGuide,
  type PropagationMethod,
  type StageDetection,
} from '@hdp/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { pickPhotos, type PhotoSource } from '@/lib/media';
import { detectStage } from '@/lib/propagation';
import { colors, space } from '@/theme/tokens';
import { AppText } from './AppText';
import { Banner } from './Banner';
import { Button } from './Button';
import { Card } from './Card';
import { Chip } from './Chip';
import { ChipGroup } from './ChipGroup';
import { OptionList } from './OptionList';
import { PhotoStrip } from './PhotoStrip';
import { TextField } from './TextField';

/** Lo que se sabe de una crianza que ya estaba en marcha. */
export type RunningState = {
  stageIndex: number | null;
  /** Días que lleva en esa etapa */
  stageDays: number;
  /** Fotos locales (se guardan en su diario al crearla) */
  photos: string[];
  /** Lo que vio la IA, para el diario */
  note?: string;
};

export const EMPTY_RUNNING: RunningState = { stageIndex: null, stageDays: 0, photos: [] };

const STAGE_DAYS = [
  { value: '0', get label() { return tr('Acaba de empezar', 'Just started'); } },
  { value: '3', get label() { return tr('Unos días', 'A few days'); } },
  { value: '7', get label() { return tr('Una semana', 'A week'); } },
  { value: '14', get label() { return tr('Dos semanas', 'Two weeks'); } },
  { value: '30', get label() { return tr('Un mes o más', 'A month or more'); } },
] as const;

/** Redondea los días que calcula la IA a la opción más cercana. */
function nearestDays(days: number): number {
  return STAGE_DAYS.map((o) => Number(o.value)).reduce((best, v) => (Math.abs(v - days) < Math.abs(best - days) ? v : best), 0);
}

type Props = {
  speciesId: string;
  method: PropagationMethod;
  guide: PropagationGuide;
  value: RunningState;
  onChange: (next: RunningState) => void;
  /** La IA contó cuántas se ven vivas: sirve para rellenar el número */
  onCount?: (n: number) => void;
};

/**
 * Crianza ya empezada: elegir la etapa a mano o con fotos (la IA dice en cuál está),
 * para seguir desde ahí sin repetir lo que ya está hecho.
 */
export function StageFinder({ speciesId, method, guide, value, onChange, onCount }: Props) {
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<StageDetection | null>(null);

  const methodName = loc(PROPAGATION_METHODS.find((m) => m.value === method)!).toLowerCase();

  const add = async (source: PhotoSource) => {
    const uris = await pickPhotos(source, 3 - value.photos.length);
    if (uris.length) onChange({ ...value, photos: [...value.photos, ...uris].slice(0, 3) });
  };

  const analyze = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await detectStage(speciesId, method, value.photos, notes);
      setResult(r);
      if (r.visible) {
        onChange({
          ...value,
          stageIndex: r.stageIndex,
          stageDays: r.daysInStage != null ? nearestDays(r.daysInStage) : value.stageDays,
          note: r.seen,
        });
        if (r.aliveCount && onCount) onCount(r.aliveCount);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('No se pudieron analizar las fotos.', "Couldn't analyse the photos."));
    } finally {
      setBusy(false);
    }
  };

  const stage = value.stageIndex != null ? guide.stages[value.stageIndex] : null;

  return (
    <View style={styles.wrap}>
      <Card style={styles.card}>
        <AppText variant="heading" color={colors.mossDeep}>
          {tr('📷 Averígualo con fotos', '📷 Find out with photos')}
        </AppText>
        <AppText variant="small" color={colors.barkSoft}>
          {tr(
            `Haz 1–3 fotos de cómo están ahora (si hay raíces, que se vean). La IA las compara con la guía y te dice en qué etapa están, para seguir desde ahí.`,
            `Take 1–3 photos of how they look now (if there are roots, show them). The AI compares them with the guide and tells you which stage they're at, so you carry on from there.`,
          )}
        </AppText>
        {value.photos.length ? (
          <PhotoStrip
            photos={value.photos}
            size={96}
            onRemove={(i) => {
              onChange({ ...value, photos: value.photos.filter((_, k) => k !== i) });
              setResult(null);
            }}
          />
        ) : null}
        {value.photos.length < 3 ? (
          <View style={styles.row}>
            <View style={styles.flex}>
              <Button label={tr('📷 Cámara', '📷 Camera')} variant="outline" onPress={() => void add('camera')} />
            </View>
            <View style={styles.flex}>
              <Button label={tr('🖼 Galería', '🖼 Gallery')} variant="outline" onPress={() => void add('library')} />
            </View>
          </View>
        ) : null}
        <TextField
          label={tr('¿Algo que contar? (opcional)', 'Anything to add? (optional)')}
          value={notes}
          onChangeText={setNotes}
          maxLength={500}
          placeholder={
            method === 'seed'
              ? tr('Ej.: las sembré hace 3 semanas, ya tienen 2 hojas', 'E.g. sown 3 weeks ago, they already have 2 leaves')
              : tr('Ej.: los puse en agua hace 2 semanas', 'E.g. I put them in water 2 weeks ago')
          }
        />
        <Button
          label={busy ? tr('Mirando las fotos…', 'Looking at the photos…') : tr('Ver en qué etapa está', 'See which stage it is at')}
          onPress={analyze}
          disabled={!value.photos.length}
          loading={busy}
        />
        {error ? (
          <Banner tone="warning" title={tr('No se pudo analizar', "Couldn't analyse")}>
            <AppText variant="small" color={colors.berry}>
              {error}
            </AppText>
          </Banner>
        ) : null}
      </Card>

      {result && !result.visible ? (
        <Banner tone="warning" title={tr(`No veo ${methodName} en las fotos`, `I can't see the ${methodName} in the photos`)}>
          <AppText variant="small" color={colors.berry}>
            {result.seen} {tr('Prueba con otras fotos más cerca, o elige la etapa abajo.', 'Try other, closer photos, or choose the stage below.')}
          </AppText>
        </Banner>
      ) : null}

      {result?.visible ? (
        <Card style={styles.card}>
          <AppText variant="label" color={colors.gold}>
            {tr('LO QUE VEO', 'WHAT I SEE')}
          </AppText>
          <AppText variant="heading" color={colors.mossDeep}>
            {tr(
              `Etapa ${result.stageIndex + 1} de ${guide.stages.length}: ${guide.stages[result.stageIndex]!.title}`,
              `Stage ${result.stageIndex + 1} of ${guide.stages.length}: ${guide.stages[result.stageIndex]!.title}`,
            )}
          </AppText>
          <View style={styles.chips}>
            <Chip
              label={STAGE_CONFIDENCE_LABELS[result.confidence]}
              tone={result.confidence === 'high' ? 'moss' : result.confidence === 'medium' ? 'gold' : 'berry'}
            />
            {result.aliveCount != null ? (
              <Chip label={tr(`${result.aliveCount} vivas`, `${result.aliveCount} alive`)} tone="water" />
            ) : null}
          </View>
          <AppText>{result.seen}</AppText>
          <AppText variant="small" color={colors.barkSoft}>
            {result.reason}
          </AppText>
          {result.warning ? (
            <Banner tone="warning" title={tr('Ojo', 'Watch out')}>
              <AppText variant="small" color={colors.berry}>
                {result.warning}
              </AppText>
            </Banner>
          ) : null}
          {result.nextSteps.length ? (
            <>
              <AppText variant="label" color={colors.gold}>
                {tr('AHORA TOCA', 'WHAT TO DO NOW')}
              </AppText>
              {result.nextSteps.map((s) => (
                <AppText key={s} variant="small">
                  · {s}
                </AppText>
              ))}
            </>
          ) : null}
          <AppText variant="small" color={colors.barkSoft}>
            {tr('¿No es esa? Cámbiala abajo.', 'Not that one? Change it below.')}
          </AppText>
        </Card>
      ) : null}

      <AppText variant="label" color={colors.gold}>
        {tr('¿EN QUÉ ETAPA ESTÁ?', 'WHICH STAGE IS IT AT?')}
      </AppText>
      <OptionList
        options={guide.stages.map((s, i) => ({
          value: String(i),
          label: `${i + 1}. ${s.title}`,
          hint: i < guide.stages.length - 1 ? tr(`Pasa a la siguiente cuando: ${s.doneWhen}`, `Next stage when: ${s.doneWhen}`) : s.summary,
        }))}
        value={value.stageIndex != null ? String(value.stageIndex) : null}
        onChange={(v) => onChange({ ...value, stageIndex: Number(v) })}
      />
      {stage ? (
        <>
          <AppText variant="label" color={colors.gold}>
            {tr(`¿CUÁNTO LLEVA EN «${stage.title.toUpperCase()}»?`, `HOW LONG HAS IT BEEN IN “${stage.title.toUpperCase()}”?`)}
          </AppText>
          <ChipGroup
            options={STAGE_DAYS}
            value={String(nearestDays(value.stageDays))}
            onChange={(v) => onChange({ ...value, stageDays: Number(v) })}
          />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  card: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
