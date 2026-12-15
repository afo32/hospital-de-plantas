import { tr } from '@hdp/shared';
import {
  addPlantSchema,
  LAST_REPOT_OPTIONS,
  LAST_WATER_OPTIONS,
  LIGHT_LEVELS,
  OVERWATERING_GUARDS,
  type OverwateringGuard,
  PLANT_LOCATIONS,
  POT_MATERIALS,
  POT_SHAPES,
  SOIL_TYPES,
} from '@hdp/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { OptionList } from '@/components/OptionList';
import { MeasureGuide } from '@/components/MeasureGuide';
import { TextField } from '@/components/TextField';
import { addPlant, hideArrivalOffer } from '@/lib/garden';
import { finishPropagation } from '@/lib/propagation';
import { apiErrorToForm } from '@/lib/forms';
import { colors, radius, space } from '@/theme/tokens';

type Answers = {
  nickname: string;
  location: string | null;
  room: string;
  lightLevel: string | null;
  potShape: string;
  potDiameterCm: string;
  potLengthCm: string;
  potHeightCm: string;
  potMaterial: string | null;
  hasDrainage: 'yes' | 'no' | null;
  soilType: string | null;
  overwateringGuard: OverwateringGuard[];
  lastRepotted: string | null;
  lastWatered: string | null;
  justBought: 'yes' | 'no' | null;
  plantHeightCm: string;
  plantWidthCm: string;
};

const num = (s: string) => {
  const n = Number(s.replace(',', '.'));
  return s.trim() && Number.isFinite(n) && n > 0 ? n : undefined;
};

const JUST_BOUGHT = [
  { value: 'yes', get label() { return tr('Sí, acaba de llegar', 'Yes, it just arrived'); }, get hint() { return tr('Te damos un plan para su primer mes: revisar plagas, adaptarla a la luz, cuándo regar y abonar…', 'We\'ll give you a plan for its first month: checking for pests, getting it used to the light, when to water and fertilize…'); } },
  { value: 'no', get label() { return tr('No, ya la tenía', 'No, I already had it'); } },
] as const;

const YES_NO = [
  { value: 'yes', get label() { return tr('Sí, tiene agujeros', 'Yes, it has holes'); } },
  { value: 'no', get label() { return tr('No tiene agujeros', 'It has no holes'); } },
] as const;

/** Cuestionario al añadir una planta. Con las respuestas, el servidor calcula su plan de cuidado. */
export default function PlantSetupScreen() {
  const { speciesId, name, fromPropagation } = useLocalSearchParams<{ speciesId: string; name?: string; fromPropagation?: string }>();
  const { user } = useAuth();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [a, setA] = useState<Answers>({
    nickname: '',
    location: null,
    room: '',
    lightLevel: null,
    potShape: 'round',
    potDiameterCm: '',
    potLengthCm: '',
    potHeightCm: '',
    potMaterial: null,
    hasDrainage: null,
    soilType: null,
    overwateringGuard: [],
    lastRepotted: null,
    lastWatered: null,
    // Si viene de una crianza, la has criado tú: no es una compra.
    justBought: fromPropagation ? 'no' : null,
    plantHeightCm: '',
    plantWidthCm: '',
  });
  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((prev) => ({ ...prev, [k]: v }));

  const toggleGuard = (g: OverwateringGuard) =>
    setA((prev) => {
      if (g === 'none') return { ...prev, overwateringGuard: ['none'] };
      const list = prev.overwateringGuard.filter((x) => x !== 'none');
      return { ...prev, overwateringGuard: list.includes(g) ? list.filter((x) => x !== g) : [...list, g] };
    });

  const rect = a.potShape === 'rectangular';
  const steps: { title: string; question: string; valid: boolean; body: ReactNode }[] = [
    {
      title: tr('Nombre', 'Name'),
      question: tr('¿Quieres ponerle un nombre?', 'Do you want to give it a name?'),
      valid: true,
      body: (
        <TextField
          label={tr('Nombre propio (opcional)', 'Custom name (optional)')}
          placeholder={name ? tr(`Por ejemplo: "${name} del salón"`, `For example: “${name} in the living room”`) : tr('Por ejemplo: "Gertrudis"', 'For example: “Gertrude”')}
          value={a.nickname}
          onChangeText={(t) => set('nickname', t)}
          maxLength={40}
        />
      ),
    },
    ...(fromPropagation
      ? []
      : [
          {
            title: tr('Llegada', 'Arrival'),
            question: tr('¿La acabas de comprar o traer a casa?', 'Did you just buy it or bring it home?'),
            valid: !!a.justBought,
            body: (
              <OptionList options={JUST_BOUGHT} value={a.justBought} onChange={(v) => set('justBought', v)} />
            ),
          },
        ]),
    {
      title: tr('Ubicación', 'Location'),
      question: tr('¿Dónde va a estar?', 'Where will it live?'),
      valid: !!a.location,
      body: (
        <>
          <OptionList options={PLANT_LOCATIONS} value={a.location} onChange={(v) => set('location', v)} />
          <TextField
            label={tr('Estancia (opcional)', 'Room (optional)')}
            placeholder={tr('Salón, terraza, cocina…', 'Living room, terrace, kitchen…')}
            value={a.room}
            onChangeText={(t) => set('room', t)}
            maxLength={40}
          />
        </>
      ),
    },
    {
      title: tr('Luz', 'Light'),
      question: tr('¿Qué luz recibirá a diario?', 'What light will it get each day?'),
      valid: !!a.lightLevel,
      body: <OptionList options={LIGHT_LEVELS} value={a.lightLevel} onChange={(v) => set('lightLevel', v)} />,
    },
    {
      title: tr('Maceta', 'Pot'),
      question: tr('¿Cómo es la maceta?', 'What is the pot like?'),
      valid: !!num(a.potDiameterCm) && !!num(a.potHeightCm) && (!rect || !!num(a.potLengthCm)) && !!a.potMaterial && !!a.hasDrainage,
      body: (
        <>
          <OptionList options={POT_SHAPES} value={a.potShape} onChange={(v) => set('potShape', v)} />
          <MeasureGuide kind="pot" shape={rect ? 'rectangular' : 'round'} />
          <View style={styles.row}>
            <View style={styles.flex}>
              <TextField
                label={rect ? tr('A · Ancho (cm)', 'A · Width (cm)') : tr('A · Diámetro (cm)', 'A · Diameter (cm)')}
                keyboardType="decimal-pad"
                value={a.potDiameterCm}
                onChangeText={(t) => set('potDiameterCm', t)}
                placeholder="15"
              />
            </View>
            {rect ? (
              <View style={styles.flex}>
                <TextField
                  label={tr('C · Largo (cm)', 'C · Length (cm)')}
                  keyboardType="decimal-pad"
                  value={a.potLengthCm}
                  onChangeText={(t) => set('potLengthCm', t)}
                  placeholder="40"
                />
              </View>
            ) : null}
            <View style={styles.flex}>
              <TextField
                label={tr('B · Alto (cm)', 'B · Height (cm)')}
                keyboardType="decimal-pad"
                value={a.potHeightCm}
                onChangeText={(t) => set('potHeightCm', t)}
                placeholder="14"
              />
            </View>
          </View>
          <AppText variant="heading" color={colors.mossDeep}>
            {tr('Material', 'Material')}</AppText>
          <OptionList options={POT_MATERIALS} value={a.potMaterial} onChange={(v) => set('potMaterial', v)} />
          <AppText variant="heading" color={colors.mossDeep}>
            {tr('Drenaje', 'Drainage')}</AppText>
          <OptionList options={YES_NO} value={a.hasDrainage} onChange={(v) => set('hasDrainage', v)} />
        </>
      ),
    },
    {
      title: tr('Sustrato', 'Soil'),
      question: tr('¿Qué tierra tiene?', 'What soil does it have?'),
      valid: !!a.soilType,
      body: <OptionList options={SOIL_TYPES} value={a.soilType} onChange={(v) => set('soilType', v)} />,
    },
    {
      title: tr('Exceso de riego', 'Overwatering'),
      question: tr('¿Cómo evitas el exceso de riego?', 'How do you avoid overwatering?'),
      valid: a.overwateringGuard.length > 0,
      body: (
        <>
          <AppText color={colors.barkSoft}>{tr('Marca todo lo que hagas.', 'Tick everything you do.')}</AppText>
          <OptionList options={OVERWATERING_GUARDS} value={a.overwateringGuard} onChange={toggleGuard} />
        </>
      ),
    },
    {
      title: tr('Trasplante', 'Repotting'),
      question: tr('¿Cuándo se trasplantó por última vez?', 'When was it last repotted?'),
      valid: !!a.lastRepotted,
      body: <OptionList options={LAST_REPOT_OPTIONS} value={a.lastRepotted} onChange={(v) => set('lastRepotted', v)} />,
    },
    {
      title: tr('Último riego', 'Last watering'),
      question: tr('¿Cuándo se regó por última vez?', 'When was it last watered?'),
      valid: !!a.lastWatered,
      body: <OptionList options={LAST_WATER_OPTIONS} value={a.lastWatered} onChange={(v) => set('lastWatered', v)} />,
    },
    {
      title: tr('Tamaño', 'Size'),
      question: tr('¿Cuánto mide la planta?', 'How big is the plant?'),
      valid: true,
      body: (
        <>
          <AppText color={colors.barkSoft}>
            {tr('Con esto sabremos si la maceta le queda bien. Si no lo sabes, puedes saltarlo y decírnoslo luego.', 'This tells us whether the pot suits it. If you don\'t know, you can skip it and tell us later.')}</AppText>
          <MeasureGuide kind="plant" />
          <View style={styles.row}>
            <View style={styles.flex}>
              <TextField
                label={tr('A · Alto (cm)', 'A · Height (cm)')}
                keyboardType="decimal-pad"
                value={a.plantHeightCm}
                onChangeText={(t) => set('plantHeightCm', t)}
                placeholder="60"
              />
            </View>
            <View style={styles.flex}>
              <TextField
                label={tr('B · Ancho (cm)', 'B · Width (cm)')}
                keyboardType="decimal-pad"
                value={a.plantWidthCm}
                onChangeText={(t) => set('plantWidthCm', t)}
                placeholder="40"
              />
            </View>
          </View>
        </>
      ),
    },
  ];

  const current = steps[step]!;
  const last = step === steps.length - 1;

  const submit = async () => {
    const gardenId = user?.defaultGardenId;
    if (!gardenId) return;
    const parsed = addPlantSchema.safeParse({
      speciesId,
      nickname: a.nickname.trim() || undefined,
      location: a.location,
      room: a.room.trim() || undefined,
      lightLevel: a.lightLevel,
      potShape: a.potShape,
      potDiameterCm: num(a.potDiameterCm),
      potLengthCm: rect ? num(a.potLengthCm) : undefined,
      potHeightCm: num(a.potHeightCm),
      potMaterial: a.potMaterial,
      hasDrainage: a.hasDrainage === 'yes',
      soilType: a.soilType,
      overwateringGuard: a.overwateringGuard,
      lastRepotted: a.lastRepotted,
      lastWatered: a.lastWatered,
      plantHeightCm: num(a.plantHeightCm),
      plantWidthCm: num(a.plantWidthCm),
      justBought: a.justBought === 'yes',
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? tr('Revisa las respuestas', 'Check your answers'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      const created = await addPlant(gardenId, parsed.data);
      // Ya ha contestado que no es nueva: no volver a preguntarlo en su ficha.
      if (a.justBought !== 'yes') void hideArrivalOffer(created.plant.id);
      // Si viene de una crianza, la crianza queda terminada y enlazada a la planta nueva.
      if (fromPropagation) {
        await finishPropagation(fromPropagation, { result: 'done', plantId: created.plant.id }).catch(() => undefined);
      }
      router.replace({ pathname: '/plant/[id]', params: { id: created.plant.id, welcome: '1' } });
    } catch (err) {
      setError(apiErrorToForm(err).general);
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: name ? tr(`Añadir ${name}`, `Add ${name}`) : tr('Añadir planta', 'Add plant') }} />
      <View style={styles.progress}>
        {steps.map((s, i) => (
          <View key={s.title} style={[styles.dot, i <= step && styles.dotOn]} />
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppText variant="label" color={colors.gold}>
          PASO {step + 1} DE {steps.length} · {current.title.toUpperCase()}
        </AppText>
        <AppText variant="title" color={colors.mossDeep}>
          {current.question}
        </AppText>
        {current.body}
        {error ? <AppText color={colors.berry}>{error}</AppText> : null}
      </ScrollView>
      <View style={styles.footer}>
        {step > 0 ? (
          <View style={styles.flex}>
            <Button label={tr('Atrás', 'Back')} variant="outline" onPress={() => setStep((s) => s - 1)} />
          </View>
        ) : null}
        <View style={styles.flexWide}>
          {last ? (
            <Button label={tr('Añadir a mi jardín', 'Add to my garden')} onPress={submit} loading={saving} />
          ) : (
            <Button
              label={current.valid ? tr('Siguiente', 'Next') : tr('Elige una opción', 'Choose an option')}
              onPress={() => setStep((s) => s + 1)}
              disabled={!current.valid}
            />
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.parchment },
  progress: { flexDirection: 'row', gap: 6, paddingHorizontal: space.lg, paddingTop: space.md },
  dot: { flex: 1, height: 5, borderRadius: radius.pill, backgroundColor: colors.parchmentDeep },
  dotOn: { backgroundColor: colors.moss },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  row: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  flexWide: { flex: 2 },
  footer: {
    flexDirection: 'row',
    gap: space.sm,
    padding: space.lg,
    paddingBottom: space.xl,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.parchment,
  },
});
