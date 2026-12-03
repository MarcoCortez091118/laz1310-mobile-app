import { PropsWithChildren, createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  Image,
  ImageBackground,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { getBootstrap } from '../features/content/api';
import { useContentVersion } from '../features/content/ContentVersionProvider';
import { useAppTheme } from '../theme/ThemeProvider';
import { backgroundImageOpacity } from '../theme/tokens';

interface BackgroundConfiguration {
  remoteImageUrl: string | null;
  remoteEnabled: boolean;
}

const BackgroundContext = createContext<BackgroundConfiguration>({
  remoteImageUrl: null,
  remoteEnabled: true,
});

// Fetch once per published content release, not once per mounted route.
export function AppBackgroundProvider({ children }: PropsWithChildren) {
  const { releaseId } = useContentVersion();
  const [configuration, setConfiguration] = useState<BackgroundConfiguration>({
    remoteImageUrl: null,
    remoteEnabled: true,
  });

  useEffect(() => {
    let active = true;
    void getBootstrap(releaseId)
      .then((bootstrap) => {
        if (active) setConfiguration({
          remoteEnabled: bootstrap.theme.backgroundEnabled ?? true,
          remoteImageUrl: bootstrap.theme.backgroundImageUrl ?? null,
        });
      })
      .catch(() => {
        if (active) setConfiguration({ remoteEnabled: true, remoteImageUrl: null });
      });

    return () => { active = false; };
  }, [releaseId]);

  return (
    <BackgroundContext.Provider value={configuration}>
      {children}
    </BackgroundContext.Provider>
  );
}

interface AppBackgroundProps extends PropsWithChildren {
  enabled?: boolean;
}

export function AppBackground({
  children,
  enabled = true,
}: AppBackgroundProps) {
  const { colors, preference } = useAppTheme();
  const { width: windowWidth } = useWindowDimensions();
  const brushWidth = Math.min(238, Math.max(170, windowWidth * 0.54));
  const brushHeight = (brushWidth * 443) / 512;
  const brushOpacity = preference === 'dark' ? 0.16 : 0.12;
  const configuration = useContext(BackgroundContext);
  const { remoteImageUrl, remoteEnabled } = configuration;
  const [failedConfiguration, setFailedConfiguration] = useState<BackgroundConfiguration | null>(null);
  const remoteFailed = failedConfiguration === configuration;

  const source = useMemo(
    () =>
      remoteImageUrl && !remoteFailed
        ? { uri: remoteImageUrl }
        : require('../../assets/brand/Back.png'),
    [remoteFailed, remoteImageUrl],
  );

  if (!enabled || !remoteEnabled) {
    return (
      <View style={[styles.root, { backgroundColor: colors.black }]}>
        {children}
      </View>
    );
  }

  return (
    <ImageBackground
      imageStyle={{ opacity: backgroundImageOpacity[preference] }}
      onError={() => { if (remoteImageUrl) setFailedConfiguration(configuration); }}
      resizeMode="cover"
      source={source}
      style={[styles.root, { backgroundColor: colors.black }]}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      >
        <Image
          accessibilityIgnoresInvertColors
          resizeMode="contain"
          source={require('../../assets/brand/brush-red-corners.png')}
          style={[
            styles.cornerBrush,
            {
              top: -brushHeight * 0.37,
              left: -brushWidth * 0.47,
              width: brushWidth,
              height: brushHeight,
              opacity: brushOpacity,
              transform: [{ rotate: '-12deg' }],
            },
          ]}
        />
        <Image
          accessibilityIgnoresInvertColors
          resizeMode="contain"
          source={require('../../assets/brand/brush-red-corners.png')}
          style={[
            styles.cornerBrush,
            {
              bottom: -brushHeight * 0.35,
              right: -brushWidth * 0.46,
              width: brushWidth,
              height: brushHeight,
              opacity: brushOpacity,
              transform: [{ rotate: '168deg' }],
            },
          ]}
        />
      </View>
      {children}
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  cornerBrush: {
    position: 'absolute',
  },
});
