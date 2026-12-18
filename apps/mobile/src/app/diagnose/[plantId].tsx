import { tr } from '@hdp/shared';
import { type BillingStatus, DIAGNOSIS_PHOTO_TIPS } from '@hdp/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { PhotoStrip } from '@/components/PhotoStrip';
import { TextField } from '@/components/TextField';
import { WaitingCard } from '@/components/WaitingCard';
import { getBillingStatus, isPaymentRequired } from '@/lib/billing';
import { startDiagnosis } from '@/lib/health';
import { pickPhotos, type PhotoSource } from '@/lib/media';
import { colors, space } from '@/theme/tokens';

const LOOKING = () => [
  tr('Mirando las hojas con lupa de enano…', 'Inspecting the leaves with a dwarf\'s magnifying glass…'),
  tr('Comparando con su ficha de cuidados…', 'Comparing with its care profile…'),
  tr('Teniendo en cuenta el tiempo de tu zona…', 'Taking your local weather into account…'),
  tr('Consultando los viejos herbarios de Rivendel…', 'Consulting the old herbals of Rivendell…'),
  tr('Pensando qué preguntarte…', 'Working out what to ask you…'),
];

/** Paso 1 de la revisión de salud: fotos y qué le notas. */
export default function DiagnoseScreen() {
  const { plantId, name } = useLocalSearchParams<{ plantId: string; name?: string }>();
  const [photos, setPhotos] = useState<(string | null)[]>([null, null, null]);
  const [symptoms, setSymptoms] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [needsPayment, setNeedsPayment] = useState(false);

  useEffect(() => {
    getBillingStatus()
      .then((b) => {
        setBilling(b);
        setNeedsPayment(b.enabled && !b.premium && b.freeLeft === 0 && b.credits === 0);
      })
      .catch(() => undefined);
  }, []);

  const pick = async (slot: number, source: PhotoSource) => {
    const [uri] = await pickPhotos(source, 1);
    if (uri) setPhotos((prev) => prev.map((p, i) => (i === slot ? uri : p)));
  };

  const ready = photos.filter((p): p is string => !!p);

  const analyze = async () => {
    setBusy(true);
    setError('');
    try {
      const d = await startDiagnosis(plantId, ready, symptoms);
      router.replace({ pathname: '/diagnosis/[id]', params: { id: d.id, left: String(d.remainingToday ?? '') } });
    } catch (err) {
      if (isPaymentRequired(err)) setNeedsPayment(true);
      else setError(err instanceof Error ? err.message : tr('No se pudieron analizar las fotos.', 'Couldn\'t analyse the photos.'));
      setBusy(false);
    }
  };

  if (busy) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Stack.Screen options={{ title: tr('Revisando…', 'Checking…') }} />
        <WaitingCard title={tr(`Examinando ${name ?? 'tu planta'}`, `Examining ${name ?? 'your plant'}`)} messages={LOOKING()} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: tr('Revisar su salud', 'Check its health') }} />
      <AppText color={colors.barkSoft}>
        {tr('Cuantas mejores sean las fotos, mejor el diagnóstico: con luz de día, enfocadas y de cerca. La primera es obligatoria.', 'The better the photos, the better the diagnosis: in daylight, in focus and up close. The first one is required.')}</AppText>

      {DIAGNOSIS_PHOTO_TIPS.map((tip, slot) => (
        <Card key={tip.title} style={styles.slot}>
          <AppText variant="bodyStrong" color={colors.mossDeep}>
            {slot + 1}. {tip.title}
            {slot > 0 ? <AppText variant="small" color={colors.barkSoft}>{tr(' (opcional)', ' (optional)')}</AppText> : null}
          </AppText>
          <AppText variant="small" color={colors.barkSoft}>
            {tip.hint}
          </AppText>
          {photos[slot] ? (
            <PhotoStrip
              photos={[photos[slot]!]}
              size={120}
              onRemove={() => setPhotos((prev) => prev.map((p, i) => (i === slot ? null : p)))}
            />
          ) : (
            <View style={styles.row}>
              <View style={styles.flex}>
                <Button label={tr('📷 Cámara', '📷 Camera')} variant="outline" onPress={() => void pick(slot, 'camera')} />
              </View>
              <View style={styles.flex}>
                <Button label={tr('🖼 Galería', '🖼 Gallery')} variant="outline" onPress={() => void pick(slot, 'library')} />
              </View>
            </View>
          )}
        </Card>
      ))}

      <TextField
        label={tr('¿Qué le notas? (opcional)', 'What have you noticed? (optional)')}
        value={symptoms}
        onChangeText={setSymptoms}
        placeholder={tr('Hojas amarillas desde hace una semana, se le caen las de abajo…', 'Yellow leaves for a week, the lower ones are dropping…')}
        multiline
        maxLength={600}
        style={styles.textarea}
      />

      {error ? (
        <Banner tone="warning" title={tr('No se pudo revisar', 'Couldn\'t run the check')}>
          <AppText variant="small" color={colors.berry}>
            {error}
          </AppText>
        </Banner>
      ) : null}

      {needsPayment ? (
        <Banner tone="warning" title={tr('Ya has usado tus revisiones gratis de este mes', 'You\'ve used your free health checks this month')}>
          <AppText variant="small">
            {tr('Hazte Premium para revisar cuando quieras, o compra un paquete de revisiones sueltas. El mes que viene vuelves a tener ', 'Go Premium to check whenever you like, or buy a pack of single checks. Next month you\'ll have ')}{billing?.freePerMonth ?? 3} gratis.
          </AppText>
          <Button label={tr('Ver opciones', 'See options')} onPress={() => router.push('/premium')} />
        </Banner>
      ) : null}

      <Button label={tr('Analizar', 'Analyse')} onPress={analyze} disabled={!photos[0] || needsPayment} />
      <AppText variant="small" color={colors.barkSoft} center>
        {quotaText(billing)}
      </AppText>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.parchment },
  content: { padding: space.lg, paddingBottom: space.xxl, gap: space.md },
  slot: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  textarea: { minHeight: 90, textAlignVertical: 'top' },
});

function quotaText(b: BillingStatus | null): string {
  if (!b || !b.enabled) return tr(`Puedes hacer hasta ${b?.dailyLimit ?? 3} revisiones al día.`, `You can run up to ${b?.dailyLimit ?? 3} checks a day.`);
  if (b.premium) return tr(`Premium: hasta ${b.premiumDailyLimit} revisiones al día.`, `Premium: up to ${b.premiumDailyLimit} checks a day.`);
  const bought = b.credits ? tr(` y ${b.credits} compradas`, ` and ${b.credits} bought`) : '';
  return tr(`Te quedan ${b.freeLeft} de ${b.freePerMonth} revisiones gratis este mes${bought}.`, `You have ${b.freeLeft} of ${b.freePerMonth} free checks left this month${bought}.`);
}
