import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../../../src/components/PrimaryButton';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { useAuth } from '../../../src/features/auth/AuthProvider';
import { requestBusinessAccountDeletion } from '../../../src/features/auth/api';
import { requestDeletionWithApple } from '../../../src/features/auth/apple';
import { firebaseAuth } from '../../../src/features/auth/firebase';
import { getFirebaseSecurityTokens } from '../../../src/features/auth/firebase';
import { useLanguage } from '../../../src/i18n/LanguageProvider';
import { useAppTheme } from '../../../src/theme/ThemeProvider';
import { fonts, radii, spacing } from '../../../src/theme/tokens';

export default function AccountScreen() {
  const router = useRouter();
  const { profile, signOut, refreshProfile, sendVerificationEmail } = useAuth();
  const { colors } = useAppTheme();
  const { language } = useLanguage();
  const english = language === 'en';
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const verify = async () => {
    if (working) return;
    setWorking(true);
    setMessage(null);
    setError(null);
    try {
      await sendVerificationEmail();
      setMessage(english ? 'Check your inbox for a verification link.' : 'Revisa tu correo para confirmar tu cuenta.');
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : english ? 'We could not send the email.' : 'No pudimos enviar el correo.');
    } finally {
      setWorking(false);
    }
  };

  const refresh = async () => {
    if (working) return;
    setWorking(true);
    setMessage(null);
    setError(null);
    try {
      await refreshProfile();
      setMessage(english ? 'Account status updated.' : 'Estado de la cuenta actualizado.');
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : english ? 'We could not update the account.' : 'No pudimos actualizar la cuenta.');
    } finally {
      setWorking(false);
    }
  };

  const confirmSignOut = () => {
    if (working) return;

    Alert.alert(
      english ? 'Sign out?' : '¿Cerrar sesión?',
      english
        ? 'You will need to sign in again to access your LA Z account.'
        : 'Tendrás que iniciar sesión nuevamente para acceder a tu cuenta LA Z.',
      [
        {
          text: english ? 'Cancel' : 'Cancelar',
          style: 'cancel',
        },
        {
          text: english ? 'Sign out' : 'Cerrar sesión',
          style: 'destructive',
          onPress: () => {
            if (working) return;
            setWorking(true);
            setMessage(null);
            setError(null);
            void signOut()
              .then(() => router.replace('/auth'))
              .catch((signOutError: unknown) => {
                setError(
                  signOutError instanceof Error
                    ? signOutError.message
                    : english
                      ? 'We could not sign you out. Please try again.'
                      : 'No pudimos cerrar tu sesión. Inténtalo de nuevo.',
                );
              })
              .finally(() => setWorking(false));
          },
        },
      ],
    );
  };

  const confirmAccountDeletionRequest = () => {
    if (working) return;
    Alert.alert(
      english ? 'Request account deletion?' : '¿Solicitar eliminación de cuenta?',
      english
        ? 'LA Z 1310 will register your request for identity verification and review. Your account and associated data are NOT deleted immediately.'
        : 'LA Z 1310 registrará tu solicitud para verificar tu identidad y revisarla. Tu cuenta y tus datos NO se eliminarán inmediatamente.',
      [
        { text: english ? 'Cancel' : 'Cancelar', style: 'cancel' },
        {
          text: english ? 'Submit request' : 'Solicitar eliminación',
          style: 'destructive',
          onPress: () => {
            if (working) return;
            setWorking(true);
            setMessage(null);
            setError(null);
            void (async () => {
              const request = await requestDeletionWithApple(firebaseAuth(), async () => {
                const tokens = await getFirebaseSecurityTokens(true);
                return requestBusinessAccountDeletion(tokens);
              });
              if (!request) return;

                setMessage(
                  request.status === 'pending_verification'
                    ? (english
                        ? 'Request registered. Your identity must be verified. Contact sales@laz1310.com to follow up.'
                        : 'Solicitud registrada. Debemos verificar tu identidad. Para dar seguimiento, escribe a sales@laz1310.com.')
                    : (english
                        ? 'Request registered and pending review. For follow-up, contact sales@laz1310.com.'
                        : 'Solicitud registrada y pendiente de revisión. Para dar seguimiento, escribe a sales@laz1310.com.'),
                );
              })().catch((requestError: unknown) => {
                const code = (requestError as { code?: string } | null)?.code;
                setError(code === 'auth/apple-revocation-requires-ios'
                  ? (english ? 'Complete this request on your iPhone or contact support.' : 'Completa esta solicitud en tu iPhone o contacta a soporte.')
                  : code === 'auth/apple-revocation-pending'
                    ? (english ? 'Request registered, but Apple authorization was not revoked. Try the same request again or contact support.' : 'Solicitud registrada, pero no se pudo revocar la autorización de Apple. Reintenta la misma solicitud o contacta a soporte.')
                    : (english ? 'We could not complete the request. Try again or contact support.' : 'No pudimos completar la solicitud. Reintenta o contacta a soporte.'));
              })
              .finally(() => setWorking(false));
          },
        },
      ],
    );
  };

  if (!profile) return null;

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title={english ? 'Account' : 'Cuenta'} />

        <Text style={[styles.title, { color: colors.white }]}>{english ? 'Your account' : 'Tu cuenta'}</Text>
        <Text style={[styles.subtitle, { color: colors.muted }]}>
          {english
            ? 'Review your email, verification status and active session.'
            : 'Consulta tu correo, estado de verificación y sesión activa.'}
        </Text>

        <View style={[styles.card, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <Text style={[styles.label, { color: colors.muted }]}>{english ? 'EMAIL' : 'CORREO'}</Text>
          <Text style={[styles.value, { color: colors.white }]}>{profile.email || (english ? 'No email' : 'Sin correo')}</Text>
          <View style={styles.statusRow}>
            <Ionicons color={profile.emailVerified ? '#56C985' : colors.red} name={profile.emailVerified ? 'checkmark-circle-outline' : 'mail-unread-outline'} size={18} />
            <Text style={[styles.verified, { color: profile.emailVerified ? '#56C985' : colors.red }]}>
              {profile.emailVerified
                ? english ? 'VERIFIED' : 'VERIFICADO'
                : english ? 'VERIFICATION PENDING' : 'PENDIENTE DE VERIFICAR'}
            </Text>
          </View>
        </View>

        {message ? <Text style={[styles.message, { color: '#56C985' }]}>{message}</Text> : null}
        {error ? <Text style={[styles.message, { color: colors.accentText }]}>{error}</Text> : null}

        <View style={styles.actions}>
          {!profile.emailVerified ? (
            <>
              <PrimaryButton disabled={working} label={working ? (english ? 'Processing…' : 'Procesando…') : (english ? 'Send verification' : 'Enviar verificación')} onPress={() => void verify()} />
              <PrimaryButton disabled={working} label={english ? 'I verified · refresh' : 'Ya verifiqué · actualizar'} onPress={() => void refresh()} secondary />
            </>
          ) : null}

          <PrimaryButton
            disabled={working}
            label={working ? (english ? 'Processing…' : 'Procesando…') : english ? 'Sign out' : 'Cerrar sesión'}
            onPress={confirmSignOut}
            secondary
          />
          <PrimaryButton
            disabled={working}
            label={english ? 'Request account deletion' : 'Solicitar eliminación de cuenta'}
            onPress={confirmAccountDeletionRequest}
            secondary
          />
          <Text
            onPress={() => {
              void Linking.openURL('https://laz1310.com/eliminar-cuenta/').catch(() => {
                setError(english ? 'Could not open the help page.' : 'No se pudo abrir la página de ayuda.');
              });
            }}
            accessibilityRole="link"
            style={[styles.deletionHelp, { color: colors.muted }]}
          >
            {english ? 'Learn about identity verification, data deletion and retention' : 'Conoce cómo verificamos tu identidad, eliminamos y conservamos datos'}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: spacing.md, paddingBottom: 80 },
  title: { fontFamily: fonts.displayExtraBold, fontSize: 30, marginTop: spacing.lg },
  subtitle: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, marginTop: 4 },
  card: { borderRadius: radii.md, borderWidth: 1, marginTop: spacing.lg, padding: spacing.md },
  label: { fontFamily: fonts.bodyBold, fontSize: 9, letterSpacing: 1 },
  value: { fontFamily: fonts.bodySemiBold, fontSize: 15, marginTop: 8 },
  statusRow: { alignItems: 'center', flexDirection: 'row', gap: 6, marginTop: 10 },
  verified: { fontFamily: fonts.bodyBold, fontSize: 9, letterSpacing: 1 },
  message: { fontFamily: fonts.bodyMedium, fontSize: 11, lineHeight: 16, marginTop: 14 },
  actions: { gap: 12, marginTop: spacing.lg },
  deletionHelp: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, textDecorationLine: 'underline', textAlign: 'center' },
});
