import { FEEDBACK_MAX, FEEDBACK_MIN, FEEDBACK_TYPES, tr, type FeedbackType } from '@hdp/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { OptionList } from '@/components/OptionList';
import { TextField } from '@/components/TextField';
import { sendFeedback } from '@/lib/feedback';
import { colors, space } from '@/theme/tokens';

/** Formulario para pedir cosas nuevas, cambios o avisar de fallos. */
export default function FeedbackScreen() {
  const [type, setType] = useState<FeedbackType | null>(null);
  const [message, setMessage] = useState('');
  const [contactOk, setContactOk] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const length = message.trim().length;
  const ready = !!type && length >= FEEDBACK_MIN;

  const placeholder =
    type === 'bug'
      ? tr(
          'Qué pasó, en qué pantalla y qué estabas haciendo. Ej.: al editar la maceta de mi monstera la app se cierra.',
          'What happened, on which screen and what you were doing. E.g. when I edit my monstera’s pot the app closes.',
        )
      : type === 'change'
        ? tr(
            'Qué cambiarías y por qué. Ej.: que el calendario empiece en lunes.',
            'What you would change and why. E.g. make the calendar start on Monday.',
          )
        : tr(
            'Cuéntanoslo con tus palabras. Ej.: me gustaría poder ver mis plantas por habitaciones.',
            'Tell us in your own words. E.g. I would like to see my plants by room.',
          );

  const send = async () => {
    if (!type || !ready) return;
    setSending(true);
    setError('');
    try {
      await sendFeedback({ type, message: message.trim(), contactOk });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('No se pudo enviar. Inténtalo de nuevo.', "Couldn't send it. Try again."));
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <View style={[styles.screen, styles.center]}>
        <AppText variant="title" color={colors.mossDeep} center>
          {tr('¡Gracias! 🌿', 'Thank you! 🌿')}
        </AppText>
        <AppText center color={colors.barkSoft}>
          {tr(
            'Leemos todas las sugerencias. Las que más se repiten son las primeras que llegan a la app.',
            'We read every suggestion. The ones we hear most often are the first to reach the app.',
          )}
        </AppText>
        <Button
          label={tr('Enviar otra', 'Send another')}
          variant="outline"
          onPress={() => {
            setSent(false);
            setType(null);
            setMessage('');
          }}
        />
        <Button label={tr('Volver al perfil', 'Back to profile')} variant="ghost" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppText color={colors.barkSoft}>
          {tr(
            '¿Echas algo de menos? ¿Cambiarías algo? ¿Algo no funciona? Cuéntanoslo: la app crece con lo que pide la gente que la usa.',
            'Missing something? Would you change something? Is something not working? Tell us: the app grows with what its users ask for.',
          )}
        </AppText>

        <Card>
          <AppText variant="heading" color={colors.mossDeep}>
            {tr('¿De qué se trata?', 'What is it about?')}
          </AppText>
          <OptionList options={FEEDBACK_TYPES} value={type} onChange={setType} />
        </Card>

        <Card>
          <TextField
            label={tr('Tu mensaje', 'Your message')}
            value={message}
            onChangeText={setMessage}
            multiline
            maxLength={FEEDBACK_MAX}
            placeholder={placeholder}
            style={styles.message}
            textAlignVertical="top"
          />
          <AppText variant="small" color={length > 0 && length < FEEDBACK_MIN ? colors.ember : colors.barkSoft}>
            {length < FEEDBACK_MIN
              ? tr(`Mínimo ${FEEDBACK_MIN} letras`, `At least ${FEEDBACK_MIN} characters`)
              : `${length} / ${FEEDBACK_MAX}`}
          </AppText>
          <View style={styles.toggle}>
            <AppText style={styles.flex}>
              {tr(
                'Podéis escribirme al email de mi cuenta si necesitáis más detalles',
                'You can email me at my account address if you need more details',
              )}
            </AppText>
            <Switch
              value={contactOk}
              onValueChange={setContactOk}
              trackColor={{ true: colors.fern, false: colors.parchmentDeep }}
              thumbColor={contactOk ? colors.moss : colors.vellum}
              accessibilityLabel={tr('Permitir que me escriban', 'Allow you to email me')}
            />
          </View>
        </Card>

        {error ? <Banner tone="warning" title={tr('No se pudo enviar', "Couldn't send")}>{error}</Banner> : null}

        <Button label={tr('Enviar sugerencia', 'Send suggestion')} onPress={send} disabled={!ready} loading={sending} />
        <AppText variant="small" color={colors.barkSoft} center>
          {tr(
            'Junto con tu mensaje se guardan tu nombre, la versión de la app y el sistema del móvil, para entender mejor los fallos.',
            'Along with your message we store your name, the app version and your phone’s system, to better understand bugs.',
          )}
        </AppText>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.parchment },
  center: { justifyContent: 'center', padding: space.lg, gap: space.md },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xl * 2 },
  message: { minHeight: 140 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  flex: { flex: 1 },
});
