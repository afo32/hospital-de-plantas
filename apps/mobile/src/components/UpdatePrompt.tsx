import { type AppVersion, appVersionSchema } from '@hdp/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import { useEffect, useState } from 'react';
import { AppState, Linking, Modal, Platform, StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { colors, radius, space } from '@/theme/tokens';
import { AppText } from './AppText';
import { Button } from './Button';

const PACKAGE = 'com.hospitaldeplantas.app';
const DISMISS_KEY = 'updateDismissed';

/** versionCode de esta instalación (lo pone EAS en cada build). */
function currentVersionCode(): number {
  return Number(Application.nativeBuildVersion) || 0;
}

/** Abre la ficha de la app en Play Store (o en la web si no hay Play Store). */
function openStore() {
  Linking.openURL(`market://details?id=${PACKAGE}`).catch(() =>
    Linking.openURL(`https://play.google.com/store/apps/details?id=${PACKAGE}`),
  );
}

/**
 * Al abrir la app (y al volver a ella) pregunta al servidor cuál es la última versión.
 * - Por debajo de la mínima: aviso obligatorio, solo "Actualizar".
 * - Por debajo de la última: aviso con "Ahora no" (no vuelve a salir para esa versión).
 */
export function UpdatePrompt() {
  const [info, setInfo] = useState<{ v: AppVersion; forced: boolean } | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let cancelled = false;

    const check = async () => {
      try {
        const v = appVersionSchema.parse(await api('/app-version', { auth: false, timeoutMs: 8000 }));
        const mine = currentVersionCode();
        if (!mine || cancelled) return;
        if (v.minimum > 0 && mine < v.minimum) return setInfo({ v, forced: true });
        if (v.latest > 0 && mine < v.latest) {
          const dismissed = Number(await AsyncStorage.getItem(DISMISS_KEY).catch(() => null)) || 0;
          if (dismissed < v.latest && !cancelled) setInfo({ v, forced: false });
        }
      } catch {
        // Sin conexión o servidor caído: no molestamos.
      }
    };

    void check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void check();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  if (!info) return null;

  const later = () => {
    void AsyncStorage.setItem(DISMISS_KEY, String(info.v.latest)).catch(() => undefined);
    setInfo(null);
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={info.forced ? () => undefined : later}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <AppText variant="heading" color={colors.mossDeep} center>
            {info.forced ? 'Actualiza la app' : 'Hay una versión nueva 🌱'}
          </AppText>
          <AppText color={colors.bark} center>
            {info.forced
              ? 'Esta versión de Hospital de Plantas ya no funciona bien con el servidor. Actualízala para seguir cuidando tus plantas.'
              : 'Actualiza Hospital de Plantas para tener las últimas mejoras y arreglos.'}
          </AppText>
          {info.v.message ? (
            <AppText variant="small" color={colors.barkSoft} center>
              {info.v.message}
            </AppText>
          ) : null}
          <Button label="Actualizar" onPress={openStore} />
          {!info.forced ? <Button label="Ahora no" variant="ghost" onPress={later} /> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(40, 32, 20, 0.45)',
    justifyContent: 'center',
    padding: space.lg,
  },
  sheet: {
    backgroundColor: colors.vellum,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
