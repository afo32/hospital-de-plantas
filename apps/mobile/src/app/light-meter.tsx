import { tr } from '@hdp/shared';
import type { LightLevel, PlantDetail, SpeciesDetail } from '@hdp/shared';
import { LightSensor } from 'expo-sensors';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { LightAdviceCard } from '@/components/LightAdviceCard';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { SunIcon } from '@/components/icons';
import { getPlant, updatePlant } from '@/lib/garden';
import { getSpeciesDetail } from '@/lib/species';
import { colors, radius, space } from '@/theme/tokens';

/** Zonas de luz (lux) y su equivalencia con las opciones del cuestionario. */
const ZONES: { max: number; level: LightLevel; label: string; color: string }[] = [
  { max: 1_000, level: 'low', get label() { return tr('Poca luz', 'Low light'); }, color: '#8C7A63' },
  { max: 10_000, level: 'bright_indirect', get label() { return tr('Luz indirecta', 'Indirect light'); }, color: '#8BA66A' },
  { max: 20_000, level: 'partial_sun', get label() { return tr('Luz brillante / sol parcial', 'Bright light / partial sun'); }, color: '#B8893B' },
  { max: Infinity, level: 'full_sun', get label() { return tr('Sol directo', 'Direct sun'); }, color: '#C9772E' },
];
const SCALE_MAX = 30_000;
const zoneOf = (lux: number) => ZONES.find((z) => lux < z.max) ?? ZONES[ZONES.length - 1]!;

/** Luxómetro con el sensor de luz del móvil (Android). Compara con lo que necesita la planta. */
export default function LightMeterScreen() {
  const { plantId } = useLocalSearchParams<{ plantId?: string }>();
  const [available, setAvailable] = useState<boolean | null>(null);
  const [lux, setLux] = useState<number | null>(null);
  const [plant, setPlant] = useState<PlantDetail | null>(null);
  const [range, setRange] = useState<{ min: number; ideal: number; max: number } | null>(null);
  const [saving, setSaving] = useState(false);
  /** Medida fijada para pedir consejos (el número en directo baila) */
  const [frozen, setFrozen] = useState<number | null>(null);
  const [estimated, setEstimated] = useState<number | null>(null);
  const { user } = useAuth();
  const samples = useRef<number[]>([]);

  useEffect(() => {
    if (!plantId) return;
    getPlant(plantId)
      .then(async ({ data }) => {
        setPlant(data);
        if (data.plant.species.id) {
          const s: SpeciesDetail = await getSpeciesDetail(data.plant.species.id);
          if (s.profile) setRange(s.profile.quickFacts.lightLux);
        }
      })
      .catch(() => undefined);
  }, [plantId]);

  useEffect(() => {
    let sub: { remove: () => void } | null = null;
    (async () => {
      const ok = Platform.OS === 'android' && (await LightSensor.isAvailableAsync().catch(() => false));
      setAvailable(ok);
      if (!ok) return;
      LightSensor.setUpdateInterval(400);
      sub = LightSensor.addListener(({ illuminance }) => {
        // Media de las últimas 5 lecturas para que el número no baile.
        samples.current = [...samples.current.slice(-4), illuminance];
        setLux(Math.round(samples.current.reduce((a, b) => a + b, 0) / samples.current.length));
      });
    })();
    return () => sub?.remove();
  }, []);

  const zone = (frozen ?? lux) != null ? zoneOf((frozen ?? lux)!) : null;
  const verdictLux = frozen ?? lux;
  const verdict =
    verdictLux == null || !range
      ? null
      : verdictLux < range.min
        ? {
            text: tr(`Le falta luz: necesita al menos ${range.min.toLocaleString('es-ES')} lux.`, `Not enough light: it needs at least ${range.min.toLocaleString('en-GB')} lux.`),
            color: colors.berry,
          }
        : verdictLux > range.max
          ? {
              text: tr(`Demasiada luz: por encima de ${range.max.toLocaleString('es-ES')} lux puede quemarse.`, `Too much light: above ${range.max.toLocaleString('en-GB')} lux it can scorch.`),
              color: colors.ember,
            }
          : {
              text: tr(`Buen sitio: está dentro de su rango (${range.min.toLocaleString('es-ES')}–${range.max.toLocaleString('es-ES')} lux).`, `Good spot: it's within its range (${range.min.toLocaleString('en-GB')}–${range.max.toLocaleString('en-GB')} lux).`),
              color: colors.moss,
            };

  const shown = frozen ?? lux;
  const save = async () => {
    const value = frozen ?? lux ?? estimated;
    if (!plantId || value == null) return;
    setSaving(true);
    try {
      await updatePlant(plantId, { lightLux: value, lightLevel: zoneOf(value).level });
      router.back();
    } catch (err) {
      Alert.alert(tr('No se pudo guardar', 'Couldn\'t save'), err instanceof Error ? err.message : tr('Inténtalo de nuevo.', 'Try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card>
        <AppText variant="heading" color={colors.mossDeep}>
          {tr('Cómo medir', 'How to measure')}</AppText>
        <AppText>
          {tr('Pon el móvil donde está la planta, con la pantalla hacia la ventana (la cámara frontal mira a la luz). Espera unos segundos a que el número se estabilice. Mide a la hora de más luz del día.', 'Put the phone where the plant is, with the screen facing the window (the front camera faces the light). Wait a few seconds for the number to settle. Measure at the brightest time of day.')}</AppText>
      </Card>

      {available === null ? <ActivityIndicator color={colors.moss} /> : null}

      {available === false ? (
        <Card>
          <AppText variant="heading" color={colors.mossDeep}>
            {tr('Este móvil no tiene sensor de luz accesible', 'This phone has no accessible light sensor')}</AppText>
          <AppText>
            {Platform.OS === 'ios'
              ? tr('El iPhone no permite a las apps leer su sensor de luz.', 'iPhones don\'t let apps read the light sensor.')
              : tr('No encontramos el sensor de luz.', 'We couldn\'t find the light sensor.')}{' '}
            {tr('Guíate por esto:', 'Use this as a guide:')}</AppText>
          <AppText>
            {
              tr('· Poca luz: lejos de ventanas, puedes leer pero cuesta.\n· Indirecta: cerca de una ventana sin sol directo; ves el cielo.\n· Brillante: junto a la ventana, sol suave unas horas.\n· Sol directo: el sol da en la planta más de 4 horas.', '· Low light: far from windows, you can read but it\'s a strain.\n· Indirect: near a window with no direct sun; you can see the sky.\n· Bright: next to the window, gentle sun for a few hours.\n· Direct sun: the sun hits the plant for more than 4 hours.')
            }
          </AppText>
        </Card>
      ) : null}

      {available && shown != null && zone ? (
        <Card style={styles.meter}>
          <SunIcon color={zone.color} size={40} />
          <AppText variant="hero" color={colors.mossDeep}>
            {shown!.toLocaleString(tr('es-ES', 'en-GB'))} lux
          </AppText>
          {frozen != null ? (
            <AppText variant="label" color={colors.gold}>
              {tr('MEDIDA FIJADA', 'MEASUREMENT FIXED')}</AppText>
          ) : null}
          <AppText variant="heading" color={zone.color}>
            {zone.label}
          </AppText>

          <View style={styles.scale}>
            {ZONES.map((z, i) => {
              const from = i === 0 ? 0 : ZONES[i - 1]!.max;
              const to = Math.min(z.max, SCALE_MAX);
              return <View key={z.level} style={{ flex: to - from, backgroundColor: z.color, opacity: 0.35 }} />;
            })}
            {range ? (
              <View
                style={[
                  styles.range,
                  {
                    left: `${(Math.min(range.min, SCALE_MAX) / SCALE_MAX) * 100}%`,
                    width: `${((Math.min(range.max, SCALE_MAX) - Math.min(range.min, SCALE_MAX)) / SCALE_MAX) * 100}%`,
                  },
                ]}
              />
            ) : null}
            <View style={[styles.needle, { left: `${(Math.min(shown!, SCALE_MAX) / SCALE_MAX) * 100}%` }]} />
          </View>
          <View style={styles.scaleLabels}>
            <AppText variant="small" color={colors.barkSoft}>
              0
            </AppText>
            <AppText variant="small" color={colors.barkSoft}>
              10.000
            </AppText>
            <AppText variant="small" color={colors.barkSoft}>
              20.000
            </AppText>
            <AppText variant="small" color={colors.barkSoft}>
              30.000+
            </AppText>
          </View>

          {range ? (
            <AppText variant="small" color={colors.barkSoft} center>
              {tr('Franja verde: lo que necesita ', 'Green band: what it needs ')}{plant?.plant.name ?? tr('la planta', 'the plant')}
            </AppText>
          ) : null}
          {verdict ? (
            <AppText variant="bodyStrong" color={verdict.color} center>
              {verdict.text}
            </AppText>
          ) : null}
        </Card>
      ) : null}

      {available && lux == null ? <ActivityIndicator color={colors.moss} /> : null}

      {available && lux != null && range ? (
        frozen == null ? (
          <Button label={tr('Fijar esta medida', 'Fix this measurement')} variant="outline" onPress={() => setFrozen(lux)} />
        ) : (
          <Button label={tr('Volver a medir', 'Measure again')} variant="ghost" onPress={() => setFrozen(null)} />
        )
      ) : null}

      {/* Consejos: con la medida fijada fuera de su rango, o sin sensor (estimando por las respuestas) */}
      {range && plant && ((frozen != null && frozen !== null && (frozen < range.min || frozen > range.max)) || available === false) ? (
        <LightAdviceCard
          key={frozen ?? 'manual'}
          lux={available === false ? null : frozen}
          range={range}
          outdoor={plant.plant.location === 'outdoor'}
          southern={(user?.lat ?? 40) < 0}
          month={new Date().getMonth() + 1}
          plantName={plant.plant.name}
          onAdvice={(a) => setEstimated(a.estimated ? a.lux : null)}
        />
      ) : null}

      {plantId && ((available && lux != null) || estimated != null) ? (
        <Button
          label={tr(`Guardar ${frozen != null ? 'esta medida ' : estimated != null && !available ? 'la estimación ' : ''}para ${plant?.plant.name ?? 'la planta'}`, `Save ${frozen != null ? 'this measurement ' : estimated != null && !available ? 'the estimate ' : ''}for ${plant?.plant.name ?? 'the plant'}`)}
          onPress={save}
          loading={saving}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.parchment },
  content: { padding: space.lg, paddingBottom: space.xxl, gap: space.md },
  meter: { alignItems: 'center', gap: space.sm, paddingVertical: space.lg },
  scale: {
    flexDirection: 'row',
    width: '100%',
    height: 18,
    borderRadius: radius.pill,
    overflow: 'hidden',
    marginTop: space.md,
  },
  range: { position: 'absolute', top: 5, height: 8, borderRadius: 4, backgroundColor: colors.moss },
  needle: {
    position: 'absolute',
    top: 0,
    width: 4,
    height: 18,
    marginLeft: -2,
    backgroundColor: colors.bark,
    borderRadius: 2,
  },
  scaleLabels: { flexDirection: 'row', justifyContent: 'space-between', width: '100%' },
});
