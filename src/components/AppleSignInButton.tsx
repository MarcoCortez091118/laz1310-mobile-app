import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { appleSignInAvailable } from '../features/auth/apple';

/** Native Apple-provided button (localized by iOS); never mount on Android/Web. */
export function AppleSignInButton({ enabled = true, busy, onPress, dark = true }: {
  enabled?: boolean; busy: boolean; onPress: () => void; dark?: boolean;
}) {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let active = true;
    if (enabled && Platform.OS === 'ios') {
      void appleSignInAvailable().then(value => { if (active) setAvailable(value); });
    } else setAvailable(false);
    return () => { active = false; };
  }, [enabled]);
  if (!enabled || !available || Platform.OS !== 'ios') return null;
  const apple = require('expo-apple-authentication') as typeof import('expo-apple-authentication');
  return <View pointerEvents={busy ? 'none' : 'auto'} style={{ opacity: busy ? 0.5 : 1 }}>
    <apple.AppleAuthenticationButton
      buttonType={apple.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={dark ? apple.AppleAuthenticationButtonStyle.WHITE : apple.AppleAuthenticationButtonStyle.BLACK}
      cornerRadius={26}
      style={{ width: '100%', height: 54 }}
      onPress={() => { if (!busy) onPress(); }}
    />
  </View>;
}
