import type { AppLanguage } from '../../i18n/LanguageProvider';
import { authFailureInfo } from './diagnostics';

export function authErrorMessage(error: unknown, language: AppLanguage = 'es') {
  const english = language === 'en';
  const diagnostic = authFailureInfo(error);
  const reference = diagnostic
    ? [
        diagnostic.stage,
        ...(diagnostic.code ? [diagnostic.code] : []),
        ...(diagnostic.httpStatus ? ['HTTP ' + diagnostic.httpStatus] : []),
        ...(diagnostic.requestId ? [diagnostic.requestId] : []),
      ].join(' · ')
    : null;
  const suffix = reference ? ' (' + reference + ')' : '';
  if (!error || typeof error !== 'object' || !('code' in error)) {
    return error instanceof Error
      ? error.message
      : english
        ? 'We could not complete authentication.'
        : 'No pudimos completar la autenticación.';
  }

  const code = String(error.code);
  if (diagnostic?.stage === 'apple-credential') {
    if (code === 'auth/account-exists-with-different-credential') {
      return english ? 'This account uses another sign-in method. Sign in with that method first.' : 'Esta cuenta utiliza otro método de acceso. Ingresa primero con ese método.';
    }
    return (english ? 'Apple sign-in could not be completed. Try again or contact support.' : 'No pudimos completar el acceso con Apple. Reintenta o contacta a soporte.') + suffix;
  }

  switch (code) {
    case 'auth/google-native-required':
      return english
        ? 'Google sign-in requires an installed Android or iOS app.'
        : 'El acceso con Google requiere la aplicación instalada en Android o iOS.';
    case 'auth/google-config-invalid':
      return english
        ? 'Google OAuth Web Client ID is invalid in this build.' + suffix
        : 'El identificador OAuth Web de Google es inválido en esta compilación.' + suffix;
    case 'auth/google-token-unavailable':
      return english
        ? 'Google did not provide a usable sign-in credential. Try again.'
        : 'Google no proporcionó una credencial válida. Inténtalo nuevamente.';
    case 'auth/operation-not-allowed':
      return english
        ? 'Google sign-in is not enabled for this app in Firebase.'
        : 'El acceso con Google todavía no está habilitado para esta app en Firebase.';
    case 'auth/account-exists-with-different-credential':
      return english
        ? 'This email uses another sign-in method. Sign in with your existing method before linking accounts.'
        : 'Este correo utiliza otro método de acceso. Ingresa con tu método anterior antes de vincular cuentas.';
    case '12501':
    case 'SIGN_IN_CANCELLED':
      return english ? 'Google sign-in cancelled.' : 'Se canceló el acceso con Google.';
    case '10':
    case '12500':
    case 'DEVELOPER_ERROR':
      return english
        ? 'Google rejected this build. Check the Android OAuth SHA fingerprints and web client ID.' + suffix
        : 'Google rechazó esta compilación. Revisa las huellas SHA de Android y el cliente OAuth web.' + suffix;
    case 'PLAY_SERVICES_NOT_AVAILABLE':
      return english
        ? 'Update or enable Google Play Services and try again.'
        : 'Actualiza o habilita Google Play Services e inténtalo de nuevo.';
    case 'auth/email-already-in-use':
      return english
        ? 'An account already exists with this email.'
        : 'Ya existe una cuenta con este correo.';
    case 'auth/invalid-email':
      return english ? 'Enter a valid email.' : 'Ingresa un correo válido.';
    case 'auth/weak-password':
      return english
        ? 'The password does not meet the security policy.'
        : 'La contraseña no cumple la política de seguridad.';
    case 'auth/invalid-credential':
      if (diagnostic?.stage === 'google-firebase-credential') {
        return (english
          ? 'Firebase rejected the Google sign-in credential. Check Google authentication configuration for this Android build.'
          : 'Firebase rechazó la credencial de Google. Revisa la configuración de autenticación de Google para esta compilación Android.') + suffix;
      }
      return english ? 'Incorrect email or password.' : 'Correo o contraseña incorrectos.';
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return english ? 'Incorrect email or password.' : 'Correo o contraseña incorrectos.';
    case 'auth/too-many-requests':
      return english
        ? 'Too many attempts. Wait a moment and try again.'
        : 'Demasiados intentos. Espera un momento e inténtalo nuevamente.';
    case 'auth/network-request-failed':
      return english
        ? 'We could not reach Firebase. Check your connection.'
        : 'No pudimos comunicarnos con Firebase. Revisa tu conexión.';
    case 'auth/user-disabled':
      return english ? 'This account is disabled.' : 'Esta cuenta está deshabilitada.';
    default: {
      // Distinguish an OAuth problem from failed App Check or API sync without
      // exposing native error messages, user data or credentials.
      if (diagnostic) {
        switch (diagnostic.stage) {
          case 'google-services':
          case 'google-account':
            return (english
              ? 'Google sign-in failed. Verify this build’s Google OAuth configuration and Android signing certificate.'
              : 'Falló el acceso con Google. Revisa la configuración OAuth y la firma Android de esta compilación.') + suffix;
          case 'google-credentials':
            return (english
              ? 'Google did not return a usable credential for Firebase.'
              : 'Google no entregó una credencial válida para Firebase.') + suffix;
          case 'google-firebase-credential':
            return (english
              ? 'Firebase could not complete Google sign-in. Check that Google sign-in is enabled for this Firebase project and the OAuth credentials match this Android build.'
              : 'Firebase no pudo completar el acceso con Google. Comprueba que Google esté habilitado en Firebase y que las credenciales OAuth coincidan con esta compilación Android.') + suffix;
          case 'firebase-credential':
            return (english
              ? 'Firebase could not accept the Google sign-in credential.'
              : 'Firebase no pudo aceptar la credencial de acceso de Google.') + suffix;
          case 'app-check':
            return (english
              ? 'This installation could not pass app security verification. Use an authorized build installed through the intended distribution channel.'
              : 'Esta instalación no superó la verificación de seguridad. Utiliza una compilación autorizada instalada desde su canal de distribución previsto.') + suffix;
          case 'api-session':
          case 'api-profile':
            return (english
              ? 'Firebase signed you in, but LA Z could not complete the session or profile synchronization.'
              : 'Firebase inició sesión, pero LA Z no pudo sincronizar la sesión o el perfil.') + suffix;
        }
      }
      return english
        ? 'We could not complete authentication.'
        : 'No pudimos completar la autenticación.';
    }
  }
}
