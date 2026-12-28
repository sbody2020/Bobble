import { DynaPuff_400Regular } from '@expo-google-fonts/dynapuff';
import {
  Sniglet_400Regular,
  Sniglet_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/sniglet';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { QueryClientProvider } from '@tanstack/react-query';
import { Href, Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useLayoutEffect, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiBootstrap } from '@/src/components/api-bootstrap';
import { AdsBootstrap } from '@/src/components/ads-bootstrap';
import { CalendarSyncBootstrap } from '@/src/components/calendar-sync-bootstrap';
import { PurchasesBootstrap } from '@/src/components/purchases-bootstrap';
import { PushBootstrap } from '@/src/components/push-bootstrap';
import { AppBackground, useAppBackdrop } from '@/src/components/ui/app-background';
import { BobbleToastHost } from '@/src/components/ui/bobble-toast';
import { useBobbleColors } from '@/src/hooks/use-bobble-colors';
import { useColorScheme } from '@/src/hooks/use-color-scheme';
import { queryClient } from '@/src/services/query-client';
import { useAppStore } from '@/src/store/app-store';
import { BobbleColors } from '@/src/theme';
import { DEFAULT_APP_BACKGROUND_COLOR } from '@/src/theme/backgrounds';

SplashScreen.preventAutoHideAsync();

void SystemUI.setBackgroundColorAsync(DEFAULT_APP_BACKGROUND_COLOR);

/** Android-only; never block root layout / QueryClientProvider if native module is missing. */
function configureAndroidNavigationBar() {
  if (Platform.OS !== 'android') return;
  try {
    // Dynamic require: a static import throws at module load when ExpoNavigationBar is absent.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const NavigationBar = require('expo-navigation-bar') as typeof import('expo-navigation-bar');
    // Light chrome → dark buttons over the light app backdrop (edge-to-edge).
    NavigationBar.setStyle('light');
    void NavigationBar.setButtonStyleAsync('dark');
  } catch {
    // Stale binary / Expo Go without the native module — config plugin still applies at build time.
  }
}

configureAndroidNavigationBar();

export const unstable_settings = {
  initialRouteName: 'index',
};

/** Paints behind Android's system nav (back / home / recents) under edge-to-edge. */
function AndroidSystemNavBackground() {
  const insets = useSafeAreaInsets();
  if (Platform.OS !== 'android' || insets.bottom <= 0) return null;

  return (
    <View
      pointerEvents="none"
      style={[styles.androidSystemNavBackground, { height: insets.bottom }]}
    />
  );
}

function NavigationThemeProvider({ children }: { children: ReactNode }) {
  const colorScheme = useColorScheme();
  const colors = useBobbleColors();
  const { color: backdropColor } = useAppBackdrop();

  const navigationTheme =
    colorScheme === 'dark'
      ? {
          ...DarkTheme,
          colors: {
            ...DarkTheme.colors,
            primary: BobbleColors.primaryLight,
            background: backdropColor,
            card: colors.surface,
            text: colors.text,
            border: colors.border,
          },
        }
      : {
          ...DefaultTheme,
          colors: {
            ...DefaultTheme.colors,
            primary: BobbleColors.primary,
            background: backdropColor,
            card: colors.surface,
            text: colors.text,
            border: colors.border,
          },
        };

  return (
    <ThemeProvider value={navigationTheme}>
      {children}
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}

function AppShell() {
  const hasHydrated = useAppStore((s) => s.hasHydrated);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const isGuest = useAppStore((s) => s.isGuest);
  const hasAppAccess = isAuthenticated || isGuest;
  const { color: backdropColor } = useAppBackdrop();
  const router = useRouter();
  const segments = useSegments();
  const [fontsLoaded] = useFonts({
    Sniglet_400Regular,
    Sniglet_800ExtraBold,
    DynaPuff_400Regular,
  });

  useLayoutEffect(() => {
    if (!hasHydrated) return;
    void SystemUI.setBackgroundColorAsync(backdropColor);
  }, [hasHydrated, backdropColor]);

  useEffect(() => {
    if (!hasHydrated || !fontsLoaded || !hasAppAccess) return;
    void SplashScreen.hideAsync();
  }, [hasHydrated, fontsLoaded, hasAppAccess]);

  // Store-driven auth guard: the persisted `isAuthenticated` flag is the single
  // source of truth for access. Signed-in users are kept out of the auth flow,
  // and signed-out users are pushed back to it from any protected screen. This
  // reacts automatically to login (`setSession`) and logout (`clearSession`).
  useEffect(() => {
    if (!hasHydrated || !fontsLoaded) return;

    const segmentList = segments as string[];
    const inAuthGroup = segmentList[0] === '(auth)';
    const inXAuthCallback = segmentList[0] === 'auth' && segmentList[1] === 'x';
    const atRootIndex = segmentList.length === 0;

    if (hasAppAccess && inAuthGroup) {
      router.replace('/(tabs)' as Href);
    } else if (!hasAppAccess && !inAuthGroup && !inXAuthCallback && !atRootIndex) {
      router.replace('/(auth)/splash' as Href);
    }
  }, [hasHydrated, fontsLoaded, hasAppAccess, segments, router]);

  if (!hasHydrated || !fontsLoaded) {
    return null;
  }

  return (
    <AppBackground>
      <ApiBootstrap />
      <AdsBootstrap />
      <CalendarSyncBootstrap />
      <PushBootstrap />
      <PurchasesBootstrap />
      <NavigationThemeProvider>
        <Stack
          screenLayout={({ children }) => <AppBackground>{children}</AppBackground>}
          screenOptions={{ contentStyle: { backgroundColor: backdropColor } }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="auth/x" options={{ headerShown: false, animation: 'none' }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="capture"
            options={{
              headerShown: false,
              animation: 'slide_from_bottom',
              contentStyle: {
                backgroundColor: backdropColor,
              },
            }}
          />
          <Stack.Screen name="bobble" options={{ headerShown: false }} />
          <Stack.Screen name="theme" options={{ headerShown: false }} />
          <Stack.Screen name="settings" options={{ headerShown: false }} />
          <Stack.Screen name="share" options={{ presentation: 'modal', headerShown: false }} />
          <Stack.Screen
            name="paywall"
            options={{
              headerShown: false,
              animation: 'slide_from_right',
              contentStyle: {
                backgroundColor: backdropColor,
              },
            }}
          />
          <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
        </Stack>
      </NavigationThemeProvider>
    </AppBackground>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AppShell />
        </QueryClientProvider>
        <BobbleToastHost />
        <AndroidSystemNavBackground />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  androidSystemNavBackground: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
  },
});
