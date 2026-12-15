import { tr } from '@hdp/shared';
import {
  CARE_AREA_LABELS,
  type Diagnosis,
  type DiagnosisAnswer,
  type DiagnosisQuestion,
  type DiagnosisResult,
  TREATMENT_WHEN_LABELS,
} from '@hdp/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip, SeverityChip } from '@/components/Chip';
import { Collapsible } from '@/components/Collapsible';
import { OptionList } from '@/components/OptionList';
import { PhotoStrip } from '@/components/PhotoStrip';
import { PhotoViewer } from '@/components/PhotoViewer';
import { ReportLink } from '@/components/ReportSheet';
import { TextField } from '@/components/TextField';
import { VineDivider } from '@/components/VineDivider';
import { WaitingCard } from '@/components/WaitingCard';
import { dateTimeLabel, shortDate } from '@/lib/dates';
import { answerDiagnosis, deleteDiagnosis, getDiagnosis, setDiagnosisStatus } from '@/lib/health';
import { colors, radius, space } from '@/theme/tokens';

const THINKING = () => [
  tr('Uniendo tus respuestas con lo que se ve en las fotos…', 'Combining your answers with what the photos show…'),
  tr('Descartando lo que no encaja…', 'Ruling out what doesn\'t fit…'),
  tr('Preparando el tratamiento paso a paso…', 'Preparing the step-by-step treatment…'),
  tr('Midiendo dosis con la balanza del boticario…', 'Measuring doses on the apothecary\'s scales…'),
];

const LIKELIHOOD_TONE = { alta: 'berry', media: 'gold', baja: 'muted' } as const;

type Answers = Record<string, string | string[]>;

/** Revisión de salud: preguntas (paso 2) y diagnóstico con tratamiento. */
export default function DiagnosisScreen() {
  const { id, left } = useLocalSearchParams<{ id: string; left?: string }>();
  const [d, setD] = useState<Diagnosis | null>(null);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState<Answers>({});
  const [thinking, setThinking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setD(await getDiagnosis(id));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('No se pudo cargar la revisión', 'Couldn\'t load the health check'));
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const setAnswer = (q: DiagnosisQuestion, value: string) =>
    setAnswers((prev) => {
      if (q.kind !== 'multi') return { ...prev, [q.id]: value };
      const current = Array.isArray(prev[q.id]) ? (prev[q.id] as string[]) : [];
      return { ...prev, [q.id]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value] };
    });

  const submit = async () => {
    setThinking(true);
    setError('');
    const list: DiagnosisAnswer[] = Object.entries(answers)
      .filter(([, v]) => (Array.isArray(v) ? v.length > 0 : v.trim().length > 0))
      .map(([questionId, value]) => ({ questionId, value }));
    try {
      setD(await answerDiagnosis(id, list));
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('No se pudo preparar el diagnóstico.', 'Couldn\'t prepare the diagnosis.'));
    } finally {
      setThinking(false);
    }
  };

  const toggleResolved = async () => {
    if (!d) return;
    setBusy(true);
    try {
      setD(await setDiagnosisStatus(d.id, d.status === 'resolved' ? 'done' : 'resolved'));
    } catch (err) {
      Alert.alert(tr('No se pudo guardar', 'Couldn\'t save'), err instanceof Error ? err.message : tr('Inténtalo de nuevo.', 'Try again.'));
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    const go = async () => {
      await deleteDiagnosis(id).catch(() => undefined);
      router.back();
    };
    if (Platform.OS === 'web') return void go();
    Alert.alert(tr('Borrar revisión', 'Delete health check'), tr('Se borrarán sus fotos y el diagnóstico.', 'Its photos and diagnosis will be deleted.'), [
      { text: tr('Cancelar', 'Cancel'), style: 'cancel' },
      { text: tr('Borrar', 'Delete'), style: 'destructive', onPress: () => void go() },
    ]);
  };

  const again = () => router.replace({ pathname: '/diagnose/[plantId]', params: { plantId: d!.plantId } });

  if (!d) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: tr('Salud', 'Health') }} />
        {error ? (
          <>
            <AppText color={colors.berry} center>
              {error}
            </AppText>
            <Button label={tr('Reintentar', 'Retry')} onPress={load} />
          </>
        ) : (
          <ActivityIndicator color={colors.moss} size="large" />
        )}
      </View>
    );
  }

  if (thinking) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Stack.Screen options={{ title: tr('Diagnosticando…', 'Diagnosing…') }} />
        <WaitingCard title={tr('Preparando el diagnóstico', 'Preparing the diagnosis')} messages={THINKING()} />
      </View>
    );
  }

  const t = d.triage;
  const leftToday = left ? Number(left) : null;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: d.result ? tr('Diagnóstico', 'Diagnosis') : tr('Unas preguntas', 'A few questions') }} />
      <AppText variant="label" color={colors.gold}>
        {dateTimeLabel(d.createdAt)}
      </AppText>
      <PhotoStrip photos={d.photos} size={96} onPress={setViewer} />
      {d.symptoms ? (
        <AppText variant="quote" color={colors.barkSoft}>
          «{d.symptoms}»
        </AppText>
      ) : null}

      {t && !t.isPlant ? (
        <>
          <Banner tone="warning" title={tr('No veo ninguna planta en las fotos', 'I can\'t see a plant in the photos')}>
            <AppText variant="small" color={colors.berry}>
              {t.observations}
            </AppText>
            <AppText variant="small" color={colors.berry}>
              {tr('No se ha gastado ninguna de tus revisiones de hoy.', 'None of today\'s checks has been used.')}</AppText>
          </Banner>
          <Button label={tr('Probar con otras fotos', 'Try other photos')} onPress={again} />
          <Button label={tr('Borrar', 'Delete')} variant="danger" onPress={remove} />
        </>
      ) : d.status === 'questions' && t ? (
        <>
          {t.photoQuality === 'poor' && t.photoTip ? (
            <Banner tone="info" title={tr('Las fotos no se ven del todo bien', 'The photos aren\'t very clear')}>
              <AppText variant="small">{t.photoTip}</AppText>
            </Banner>
          ) : null}

          <Card style={styles.block}>
            <AppText variant="heading" color={colors.mossDeep}>
              {tr('Lo que veo', 'What I see')}</AppText>
            <AppText>{t.observations}</AppText>
          </Card>

          {t.hypotheses.length ? (
            <Card style={styles.block}>
              <AppText variant="heading" color={colors.mossDeep}>
                {tr('Lo que podría ser', 'What it could be')}</AppText>
              {t.hypotheses.map((h) => (
                <View key={h.name} style={styles.hypo}>
                  <View style={styles.hypoTitle}>
                    <AppText variant="bodyStrong" style={styles.flex}>
                      {h.name}
                    </AppText>
                    <Chip label={tr(`Probabilidad ${h.likelihood}`, `Likelihood: ${h.likelihood}`)} tone={LIKELIHOOD_TONE[h.likelihood]} />
                  </View>
                  <AppText variant="small" color={colors.barkSoft}>
                    {h.why}
                  </AppText>
                </View>
              ))}
            </Card>
          ) : null}

          <VineDivider />
          <AppText variant="title" color={colors.mossDeep}>
            {tr('Para afinar, cuéntame:', 'To narrow it down, tell me:')}</AppText>
          {t.questions.map((q, i) => (
            <Card key={q.id} style={styles.block}>
              <AppText variant="bodyStrong" color={colors.mossDeep}>
                {i + 1}. {q.text}
              </AppText>
              {q.help ? (
                <AppText variant="small" color={colors.barkSoft}>
                  {q.help}
                </AppText>
              ) : null}
              {q.kind === 'text' ? (
                <TextField
                  label={tr('Tu respuesta', 'Your answer')}
                  value={typeof answers[q.id] === 'string' ? (answers[q.id] as string) : ''}
                  onChangeText={(v) => setAnswer(q, v)}
                  multiline
                  maxLength={400}
                />
              ) : (
                <OptionList
                  options={q.options.map((o) => ({ value: o, label: o }))}
                  value={q.kind === 'multi' ? ((answers[q.id] as string[] | undefined) ?? []) : ((answers[q.id] as string) ?? null)}
                  onChange={(v) => setAnswer(q, v)}
                />
              )}
            </Card>
          ))}

          {error ? (
            <Banner tone="warning" title={tr('No se pudo preparar el diagnóstico', 'Couldn\'t prepare the diagnosis')}>
              <AppText variant="small" color={colors.berry}>
                {error}
              </AppText>
            </Banner>
          ) : null}
          <Button label={tr('Ver el diagnóstico', 'See the diagnosis')} onPress={submit} />
          <AppText variant="small" color={colors.barkSoft} center>
            {tr('Puedes dejar alguna sin responder, pero cuantas más contestes, más preciso será.', 'You can leave some unanswered, but the more you answer, the more accurate it will be.')}{leftToday !== null && !Number.isNaN(leftToday) ? tr(` Te quedan ${leftToday} revisiones hoy.`, ` You have ${leftToday} checks left today.`) : ''}
          </AppText>
        </>
      ) : d.result ? (
        <ResultView d={d} result={d.result} />
      ) : null}

      {d.result ? (
        <View style={styles.actions}>
          <Button
            label={d.status === 'resolved' ? tr('Volver a "en tratamiento"', 'Back to “in treatment”') : tr('¡Ya está curada!', 'It\'s cured!')}
            variant={d.status === 'resolved' ? 'outline' : 'primary'}
            onPress={toggleResolved}
            loading={busy}
          />
          <Button label={tr('Hacer una revisión nueva', 'Run a new check')} variant="outline" onPress={again} />
          <Button label={tr('Borrar esta revisión', 'Delete this check')} variant="danger" onPress={remove} />
        </View>
      ) : null}

      <PhotoViewer photos={d.photos} index={viewer} onClose={() => setViewer(null)} />
    </ScrollView>
  );
}

function ResultView({ d, result: r }: { d: Diagnosis; result: DiagnosisResult }) {
  const t = d.triage;
  return (
    <>
      {d.status === 'resolved' ? (
        <Banner tone="success" title={tr('Marcada como curada 🌿', 'Marked as cured 🌿')}>
          <AppText variant="small" color={colors.mossDeep}>
            {tr('Sigue con los cambios de cuidados para que no vuelva a pasar.', 'Keep up the care changes so it doesn\'t happen again.')}</AppText>
        </Banner>
      ) : null}

      <View style={styles.block}>
        <AppText variant="hero" color={colors.mossDeep}>
          {r.title}
        </AppText>
        <View style={styles.chips}>
          <SeverityChip severity={r.severity} />
          <Chip label={tr(`Seguridad ${r.confidence}`, `Confidence: ${r.confidence}`)} tone="muted" />
          {r.contagious ? <Chip label={tr('Contagioso: sepárala', 'Contagious: keep it apart')} tone="berry" /> : null}
        </View>
        <AppText>{r.summary}</AppText>
      </View>

      {r.causes.length ? (
        <Card style={styles.block}>
          <AppText variant="heading" color={colors.mossDeep}>
            {tr('Por qué le pasa', 'Why it\'s happening')}</AppText>
          {r.causes.map((c) => (
            <View key={c.name} style={styles.item}>
              <AppText variant="bodyStrong">{c.name}</AppText>
              <AppText variant="small" color={colors.barkSoft}>
                {c.explanation}
              </AppText>
            </View>
          ))}
        </Card>
      ) : null}

      {r.steps.length ? (
        <Card style={styles.block}>
          <AppText variant="heading" color={colors.mossDeep}>
            {tr('Tratamiento paso a paso', 'Step-by-step treatment')}</AppText>
          {r.steps.map((s, i) => (
            <View key={`${i}-${s.title}`} style={styles.step}>
              <View style={styles.stepNumber}>
                <AppText variant="bodyStrong" color={colors.vellum}>
                  {i + 1}
                </AppText>
              </View>
              <View style={styles.flex}>
                <Chip label={TREATMENT_WHEN_LABELS[s.when]} tone={s.when === 'hoy' ? 'berry' : s.when === 'esta_semana' ? 'gold' : 'moss'} />
                <AppText variant="bodyStrong">{s.title}</AppText>
                <AppText variant="small" color={colors.barkSoft}>
                  {s.detail}
                </AppText>
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      {r.careChanges.length ? (
        <Card style={styles.block}>
          <AppText variant="heading" color={colors.mossDeep}>
            {tr('Cambia esto en sus cuidados', 'Change this in its care')}</AppText>
          {r.careChanges.map((c, i) => (
            <View key={i} style={styles.item}>
              <AppText variant="label" color={colors.gold}>
                {CARE_AREA_LABELS[c.area].toUpperCase()}
              </AppText>
              <AppText>{c.change}</AppText>
            </View>
          ))}
        </Card>
      ) : null}

      {r.avoid.length ? (
        <Card style={styles.block}>
          <AppText variant="heading" color={colors.berry}>
            {tr('Evita', 'Avoid')}</AppText>
          {r.avoid.map((a) => (
            <AppText key={a}>✗ {a}</AppText>
          ))}
        </Card>
      ) : null}

      <Card style={styles.block}>
        <AppText variant="heading" color={colors.mossDeep}>
          {tr('Seguimiento', 'Follow-up')}</AppText>
        {r.recoveryDays ? <AppText>{tr('Deberías ver mejoría en unos ', 'You should see improvement in about ')}{r.recoveryDays} {tr(' días.', ' days.')}</AppText> : null}
        {d.followUpDay && d.status !== 'resolved' ? (
          <AppText>
            {tr('Te avisaré para revisarla el ', 'I\'ll remind you to check it on ')}<AppText variant="bodyStrong">{shortDate(d.followUpDay)}</AppText>.
          </AppText>
        ) : null}
        <AppText variant="small" color={colors.barkSoft}>
          {tr('Si no mejora: ', 'If it doesn\'t improve: ')}{r.whenToWorry}
        </AppText>
      </Card>

      <ReportLink target={{ targetType: 'diagnosis', targetId: d.id }} label={tr('Informar de un problema con este diagnóstico', 'Report a problem with this diagnosis')} />

      {t ? (
        <Collapsible title={tr('Lo que vi y lo que respondiste', 'What I saw and what you answered')}>
          <AppText>{t.observations}</AppText>
          {t.questions.map((q) => {
            const a = d.answers.find((x) => x.questionId === q.id)?.value;
            return (
              <View key={q.id} style={styles.item}>
                <AppText variant="small" color={colors.barkSoft}>
                  {q.text}
                </AppText>
                <AppText variant="bodyStrong">{Array.isArray(a) ? a.join(', ') : a || tr('Sin responder', 'Unanswered')}</AppText>
              </View>
            );
          })}
        </Collapsible>
      ) : null}
    </>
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
  block: { gap: space.sm },
  flex: { flex: 1, gap: 4 },
  hypo: { gap: 2, paddingTop: space.xs },
  hypoTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  item: { gap: 2, paddingTop: space.xs },
  step: { flexDirection: 'row', gap: space.md, paddingTop: space.sm },
  stepNumber: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: colors.moss,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { gap: space.sm, marginTop: space.md },
});
