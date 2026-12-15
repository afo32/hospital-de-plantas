import { tr } from '@hdp/shared';
import { registerSchema } from '@hdp/shared';
import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { AuthHeader } from '@/components/AuthHeader';
import { AuthScreen } from '@/components/AuthScreen';
import { Button } from '@/components/Button';
import { GoogleSection } from '@/components/GoogleSection';
import { TextField } from '@/components/TextField';
import { apiErrorToForm, validate, type FieldErrors } from '@/lib/forms';
import { colors, space } from '@/theme/tokens';

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [general, setGeneral] = useState('');
  const [loading, setLoading] = useState(false);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  async function submit() {
    setGeneral('');
    const result = validate(registerSchema, { name, email, password });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await signUp(result.data);
    } catch (err) {
      const { fields, general: msg } = apiErrorToForm(err);
      setErrors(fields);
      setGeneral(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen>
      <AuthHeader title={tr('Crea tu jardín', 'Create your garden')} subtitle={tr('Toda gran arboleda empezó con una semilla', 'Every great grove started with a seed')} />

      <TextField
        label={tr('¿Cómo te llamas?', 'What\'s your name?')}
        value={name}
        onChangeText={setName}
        error={errors.name}
        placeholder={tr('Tu nombre', 'Your name')}
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
      />
      <TextField
        ref={emailRef}
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        placeholder={tr('tu@email.com', 'you@email.com')}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label={tr('Contraseña', 'Password')}
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        placeholder={tr('Mínimo 8 caracteres', 'At least 8 characters')}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
      />

      {general ? (
        <AppText color={colors.berry} center>
          {general}
        </AppText>
      ) : null}

      <Button label={tr('Crear cuenta', 'Create account')} onPress={submit} loading={loading} />

      <GoogleSection onError={setGeneral} />

      <View style={styles.footer}>
        <AppText color={colors.barkSoft}>{tr('¿Ya tienes cuenta?', 'Already have an account?')}</AppText>
        <Link href="/login" replace>
          <AppText variant="bodyStrong" color={colors.moss}>
            {tr('Entra', 'Sign in')}</AppText>
        </Link>
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', justifyContent: 'center', gap: space.xs, flexWrap: 'wrap' },
});
