import {
  BarlowCondensed_700Bold,
  BarlowCondensed_800ExtraBold,
  BarlowCondensed_900Black,
} from '@expo-google-fonts/barlow-condensed';
import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
} from '@expo-google-fonts/outfit';
import { useFonts } from 'expo-font';
import {
  DarkTheme,
  DefaultTheme,
  SplashScreen,
  Stack,
  ThemeProvider as NavigationThemeProvider,
  usePathname,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Appearance, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppBackground, AppBackgroundProvider } from '../src/components/AppBackground';
import { MiniPlayer } from '../src/components/MiniPlayer';
import { AuthProvider } from '../src/features/auth/AuthProvider';
import { ContentVersionProvider } from '../src/features/content/ContentVersionProvider';
import { PushNotificationsProvider } from '../src/features/notifications/PushNotificationsProvider';
import { ProgramRemindersProvider } from '../src/features/programs/ProgramRemindersProvider';
import { RadioProvider } from '../src/features/radio/RadioProvider';
import { useRadio } from '../src/features/radio/useRadio';
import { WeatherUnitProvider } from '../src/features/weather/WeatherUnitProvider';
import { LanguageProvider } from '../src/i18n/LanguageProvider';
import { ThemeProvider, useAppTheme } from '../src/theme/ThemeProvider';

void SplashScreen.preventAutoHideAsync();

function AppNavigator() {
  const pathname = usePathname();
  const { hasStarted } = useRadio();
  const { colors, preference, hydrated } = useAppTheme();
  const navigationTheme = useMemo(() => {
    const base = preference === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        primary: colors.red,
        background: colors.black,
        card: colors.surface,
        text: colors.white,
        border: colors.border,
        notification: colors.red,
      },
    };
  }, [colors, preference]);
  const [miniPlayerDismissed, setMiniPlayerDismissed] = useState(false);

  useEffect(() => {
    if (!hasStarted || pathname === '/radio') {
      setMiniPlayerDismissed(false);
    }
  }, [hasStarted, pathname]);

  const showMiniPlayer =
    hasStarted &&
    !miniPlayerDismissed &&
    pathname !== '/' &&
    pathname !== '/radio';

  const weatherDetail = pathname.startsWith('/weather/');

  useEffect(() => {
    if (!hydrated) return;
    // Native iOS controls (e.g. keyboard) follow the app's preference too.
    // Leave Android activity/system appearance behavior unchanged.
    if (Platform.OS === 'ios') Appearance.setColorScheme(preference);
  }, [hydrated, preference]);

  useEffect(() => {
    if (hydrated) void SplashScreen.hideAsync();
  }, [hydrated]);

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <AppBackgroundProvider>
        <View style={[styles.app, { backgroundColor: colors.black }]}>
          <StatusBar style={weatherDetail || preference === 'dark' ? 'light' : 'dark'} />
          <Stack
            screenLayout={({ children, route }) => (
              <AppBackground enabled={route.name !== 'weather/[city]'}>
                {children}
              </AppBackground>
            )}
            screenOptions={({ route }) => ({
              animation: 'slide_from_right',
              contentStyle: { backgroundColor: colors.black },
              headerShown: false,
              statusBarStyle: route.name === 'weather/[city]' || preference === 'dark' ? 'light' : 'dark',
            })}
          >
            <Stack.Screen name="index" options={{ animation: 'none' }} />
            <Stack.Screen name="home" options={{ animation: 'none' }} />
            <Stack.Screen name="radio" options={{ animation: 'none' }} />
            <Stack.Screen name="explore" options={{ animation: 'none' }} />
            <Stack.Screen name="profile/index" options={{ animation: 'none' }} />
          </Stack>
          <MiniPlayer
            onDismiss={() => setMiniPlayerDismissed(true)}
            visible={showMiniPlayer}
          />
        </View>
      </AppBackgroundProvider>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    BarlowCondensed_700Bold,
    BarlowCondensed_800ExtraBold,
    BarlowCondensed_900Black,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <LanguageProvider>
          <WeatherUnitProvider>
            <AuthProvider>
              <ContentVersionProvider>
                <PushNotificationsProvider>
                  <ProgramRemindersProvider>
                    <RadioProvider>
                      <AppNavigator />
                    </RadioProvider>
                  </ProgramRemindersProvider>
                </PushNotificationsProvider>
              </ContentVersionProvider>
            </AuthProvider>
          </WeatherUnitProvider>
        </LanguageProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  app: {
    flex: 1,
  },
});
