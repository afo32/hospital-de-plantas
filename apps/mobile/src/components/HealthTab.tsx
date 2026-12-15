import { tr } from '@hdp/shared';
import type { Diagnosis } from '@hdp/shared';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { dateTimeLabel, relativeDay } from '@/lib/dates';
import { getDiagnoses } from '@/lib/health';
import { imageSource } from '@/lib/media';
import { colors, radius, space } from '@/theme/tokens';
import { AppText } from './AppText';
import { Banner } from './Banner';
import { Button } from './Button';
import { Card } from './Card';
import { DiagnosisStatusChip, SeverityChip } from './Chip';

type Props = { plantId: string; plantName: string; today: string };

/** Pestaña "Salud": revisiones con IA y su historial. */
export function HealthTab({ plantId, plantName, today }: Props) {
  const [items, setItems] = useState<Diagnosis[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await getDiagnoses(plantId);
      setItems(res.data);
      setOffline(res.offline);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('No se pudo cargar su historial de salud', 'Couldn\'t load its health history'));
    }
  }, [plantId]);

  // Se recarga al volver de una revisión.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const start = () => router.push({ pathname: '/diagnose/[plantId]', params: { plantId, name: plantName } });
  const due = items?.find((d) => d.status === 'done' && d.followUpDay && d.followUpDay <= today);
  const pending = items?.find((d) => d.status === 'questions' && d.triage?.isPlant);

  return (
    <View style={styles.wrap}>
      <Card style={styles.intro}>
        <AppText variant="heading" color={colors.mossDeep}>
          {tr('¿Le pasa algo a ', 'Something wrong with ')}{plantName}?
        </AppText>
        <AppText color={colors.barkSoft}>
          {tr('Hazle hasta 3 fotos. La IA las mira, te pregunta por la tierra, el riego y lo que haya cambiado, y te da un tratamiento paso a paso.', 'Take up to 3 photos. The AI looks at them, asks about the soil, watering and anything that\'s changed, and gives you a step-by-step treatment.')}</AppText>
        <Button label={tr('Revisar su salud', 'Check its health')} onPress={start} disabled={offline} />
        {offline ? (
          <AppText variant="small" color={colors.berry}>
            {tr('Necesitas conexión para hacer una revisión.', 'You need a connection to run a check.')}</AppText>
        ) : null}
      </Card>

      {due ? (
        <Banner tone="info" title={tr(`Toca ver cómo sigue (${relativeDay(due.followUpDay!, today).toLowerCase()})`, `Time to see how it's doing (${relativeDay(due.followUpDay!, today).toLowerCase()})`)}>
          <AppText variant="small">
            {tr('Revisa si ha mejorado de "', 'Check whether it has improved from “')}{due.result?.title}{tr('". Si ya está bien, márcala como curada; si no, haz una revisión nueva para comparar.', '”. If it\'s fine now, mark it as cured; if not, run a new check to compare.')}</AppText>
          <Button
            label={tr('Ver el tratamiento', 'See the treatment')}
            variant="outline"
            onPress={() => router.push({ pathname: '/diagnosis/[id]', params: { id: due.id } })}
          />
        </Banner>
      ) : null}

      {pending ? (
        <Banner tone="info" title={tr('Tienes una revisión a medias', 'You have an unfinished check')}>
          <AppText variant="small">{tr('Responde a las preguntas para ver el diagnóstico.', 'Answer the questions to see the diagnosis.')}</AppText>
          <Button
            label={tr('Continuar', 'Continue')}
            variant="outline"
            onPress={() => router.push({ pathname: '/diagnosis/[id]', params: { id: pending.id } })}
          />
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
      ) : items.length ? (
        <>
          <AppText variant="heading" color={colors.mossDeep}>
            {tr('Historial', 'History')}</AppText>
          {items.map((d) => (
            <Card
              key={d.id}
              style={styles.item}
              onPress={() => router.push({ pathname: '/diagnosis/[id]', params: { id: d.id } })}
              accessibilityLabel={d.result?.title ?? tr('Revisión sin terminar', 'Unfinished check')}
            >
              {d.photos[0] ? <Image source={imageSource(d.photos[0])} style={styles.thumb} contentFit="cover" /> : null}
              <View style={styles.itemText}>
                <AppText variant="bodyStrong" color={colors.mossDeep}>
                  {d.result?.title ?? (d.triage?.isPlant === false ? tr('No se veía la planta', 'The plant wasn\'t visible') : tr('Revisión sin terminar', 'Unfinished check'))}
                </AppText>
                <AppText variant="small" color={colors.barkSoft}>
                  {dateTimeLabel(d.createdAt)}
                </AppText>
                <View style={styles.chips}>
                  <DiagnosisStatusChip d={d} />
                  {d.result && d.result.severity !== 'none' ? <SeverityChip severity={d.result.severity} /> : null}
                </View>
              </View>
            </Card>
          ))}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  intro: { gap: space.md },
  center: { alignItems: 'center', gap: space.md },
  item: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  thumb: { width: 64, height: 64, borderRadius: radius.sm, backgroundColor: colors.parchmentDeep },
  itemText: { flex: 1, gap: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
