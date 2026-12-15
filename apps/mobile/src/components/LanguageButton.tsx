import { LANGUAGE_OPTIONS, tr, type Lang } from '@hdp/shared';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { useLanguage } from '@/lib/i18n';
import { colors, radius, space } from '@/theme/tokens';
import { ActionSheet } from './ActionSheet';
import { AppText } from './AppText';

/** Botón pequeño (🌐 ES / EN) para cambiar el idioma de la app. Se guarda también en la cuenta. */
export function LanguageButton() {
  const { lang, setLang } = useLanguage();
  const { status, updateMe } = useAuth();
  const [open, setOpen] = useState(false);
  const current = LANGUAGE_OPTIONS.find((o) => o.value === lang) ?? LANGUAGE_OPTIONS[0];

  const choose = async (next: Lang) => {
    setOpen(false);
    if (next === lang) return;
    await setLang(next);
    // Si no hay conexión se queda en este móvil; se sincroniza la próxima vez que cambie.
    if (status === 'signedIn') void updateMe({ language: next }).catch(() => undefined);
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        hitSlop={8}
        style={styles.chip}
        accessibilityRole="button"
        accessibilityLabel={tr('Cambiar idioma', 'Change language')}
      >
        <AppText variant="label" color={colors.mossDeep}>
          🌐 {current.short}
        </AppText>
      </Pressable>
      <ActionSheet
        visible={open}
        title={tr('Idioma', 'Language')}
        message={tr('Toda la app, los avisos y las fichas.', 'The whole app, reminders and plant profiles.')}
        actions={LANGUAGE_OPTIONS.map((o) => ({
          label: `${o.value === lang ? '✓ ' : ''}${o.label}`,
          onPress: () => void choose(o.value),
        }))}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.vellum,
  },
});
