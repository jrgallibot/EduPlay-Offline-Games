import React, { useEffect, useState } from 'react';
import { Platform, View, ActivityIndicator } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import RootNavigator, {
  RootStackParamList,
  linking,
} from './src/navigation/RootNavigator';
import { initDB } from './src/database/db';
import { initializeAudio, loadSoundSetting } from './src/utils/sound';
import { enforceHttpsOnWeb } from './src/utils/security';
import { applySeoForRoute } from './src/utils/seo';
import { initPwaOnWeb } from './src/utils/pwa';
import { trackPageView } from './src/utils/analytics';
import { CookieBanner } from './src/components/CookieBanner';
import { PwaStatusBar } from './src/components/PwaStatusBar';
import { COLORS } from './src/theme/colors';

const navigationRef = createNavigationContainerRef<RootStackParamList>();

// Single scroll on web: app fills viewport; only inner ScrollView scrolls (no body scroll).
const rootStyle =
  Platform.OS === 'web'
    ? {
        flex: 1 as const,
        height: '100vh' as unknown as number,
        overflow: 'hidden' as const,
      }
    : { flex: 1 as const };

export default function App() {
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    // Enforce HTTPS in production web environments
    if (enforceHttpsOnWeb()) return;

    // Apply initial SEO metadata, PWA manifest & register offline Service Worker on web
    applySeoForRoute('Home');
    initPwaOnWeb();

    let cancelled = false;
    const setup = async () => {
      try {
        await initDB();
        if (cancelled) return;
        loadSoundSetting();
        setDbReady(true);
        // Non-blocking audio init for fast startup
        initializeAudio().catch(() => {});
      } catch (e) {
        console.error('App initialization error:', e);
        if (!cancelled) setDbReady(true);
      }
    };
    setup();
    return () => {
      cancelled = true;
    };
  }, []);

  // Web: lock viewport so only the in-app ScrollView scrolls (no double scrollbar)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const html = document.documentElement;
    const body = document.body;
    html.style.height = '100%';
    html.style.overflow = 'hidden';
    body.style.height = '100%';
    body.style.overflow = 'hidden';
    body.style.margin = '0';
    const root = document.getElementById('root');
    if (root) {
      const el = root as HTMLElement;
      el.style.height = '100%';
      el.style.minHeight = '100%';
      el.style.overflow = 'hidden';
    }
  }, []);

  const handleRouteSync = () => {
    const current = navigationRef.getCurrentRoute();
    if (current?.name) {
      applySeoForRoute(current.name);
      trackPageView(current.name);
    }
  };

  if (!dbReady) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" backgroundColor={COLORS.primaryDark} />
        <View style={loadingWrapStyle}>
          <ActivityIndicator size="large" color={COLORS.primaryDark} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" backgroundColor={COLORS.primaryDark} />
      <GestureHandlerRootView style={rootStyle}>
        <View style={navWrapStyle}>
          <PwaStatusBar />
          <NavigationContainer
            ref={navigationRef}
            linking={linking}
            onReady={handleRouteSync}
            onStateChange={handleRouteSync}
          >
            <RootNavigator />
          </NavigationContainer>
          <CookieBanner
            onOpenPrivacy={() => {
              if (navigationRef.isReady()) {
                navigationRef.navigate('PrivacyPolicy');
              }
            }}
          />
        </View>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

const navWrapStyle = { flex: 1, minHeight: 0 };
const loadingWrapStyle = {
  flex: 1,
  justifyContent: 'center' as const,
  alignItems: 'center' as const,
  backgroundColor: COLORS.background,
};
