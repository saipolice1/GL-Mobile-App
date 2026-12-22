import * as Sentry from '@sentry/react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useQueryClient } from '@tanstack/react-query';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { AppReadyProvider, useAppReady } from '../../context/AppReadyContext';
import { ALL_PRODUCTS_KEY, ALL_PRODUCTS_STALE_MS, loadCatalogue } from '../../services/catalogue';

const FADE_OUT_MS = 200;
// If the logo never reports that it has drawn, stop waiting for it after this long
const LOGO_FALLBACK_MS = 600;

// Hide the native launch screen once (logo loaded, or fallback timer)
let _splashHidden = false;
function hideSplash() {
  if (_splashHidden) return;
  _splashHidden = true;
  SplashScreen.hideAsync().catch(() => {});
}

// Covers the app with the logo until there is something to show underneath: the
// first screen, or the age gate. It never waits for a timer or for products.
const IntroOverlay = ({ children }) => {
  const { contentReady, introComplete, markIntroComplete } = useAppReady();
  const queryClient = useQueryClient();
  // Already played this launch (e.g. remounted by signing out) — don't show it again
  const [overlayVisible, setOverlayVisible] = useState(!introComplete);
  const [logoDrawn, setLogoDrawn] = useState(_splashHidden);
  // Only show the progress bar if we are still loading once the logo takes over
  // from the launch screen; otherwise it would just flash.
  const [showProgress, setShowProgress] = useState(false);
  const contentReadyRef = useRef(contentReady);
  contentReadyRef.current = contentReady;
  const fade = useRef(new Animated.Value(1)).current;
  const progress = useRef(new Animated.Value(0)).current;

  // Keep the native launch screen up until the intro logo has drawn so the
  // handover never shows a white screen.
  const handleLogoDrawn = useCallback(() => {
    hideSplash();
    setShowProgress(shown => shown || !contentReadyRef.current);
    setLogoDrawn(true);
  }, []);

  useEffect(() => {
    // Products load in the background: device cache first, otherwise from Wix.
    // Search uses the same query, so opening it early joins this request.
    queryClient.prefetchQuery({
      queryKey: ALL_PRODUCTS_KEY,
      queryFn: () => loadCatalogue(),
      staleTime: ALL_PRODUCTS_STALE_MS,
    });
  }, [queryClient]);

  useEffect(() => {
    if (!overlayVisible) return undefined;
    const logoFallback = setTimeout(handleLogoDrawn, LOGO_FALLBACK_MS);
    // Moves quickly to 60%, then creeps towards 90% while loading
    const loading = Animated.sequence([
      Animated.timing(progress, {
        toValue: 0.6,
        duration: 1200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
      Animated.timing(progress, {
        toValue: 0.9,
        duration: 5800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]);
    loading.start();
    return () => {
      clearTimeout(logoFallback);
      loading.stop();
    };
  }, []);

  useEffect(() => {
    if (!overlayVisible || !contentReady || !logoDrawn) return;
    // Lets the age gate appear over the fading logo rather than after a white gap
    markIntroComplete();
    Animated.timing(progress, {
      toValue: 1,
      duration: FADE_OUT_MS,
      useNativeDriver: false,
    }).start();
    Animated.timing(fade, {
      toValue: 0,
      duration: FADE_OUT_MS,
      useNativeDriver: true,
    }).start(() => setOverlayVisible(false));
  }, [contentReady, logoDrawn]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {overlayVisible && (
        <Animated.View
          style={[StyleSheet.absoluteFill, styles.overlay, { opacity: fade }]}
          // Taps go straight to the app as soon as the logo starts fading
          pointerEvents={introComplete ? 'none' : 'auto'}
        >
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logo}
            resizeMode="contain"
            fadeDuration={0}
            onLoad={handleLogoDrawn}
            onError={() => {
              handleLogoDrawn();
              Sentry.captureMessage('AppIntro: logo image failed to load', { level: 'warning' });
            }}
          />
          <View style={[styles.progressTrack, { opacity: showProgress ? 1 : 0 }]}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  width: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '100%'],
                  }),
                },
              ]}
            />
          </View>
        </Animated.View>
      )}
    </View>
  );
};

export const AppIntroScreen = ({ children }) => (
  <AppReadyProvider>
    <IntroOverlay>{children}</IntroOverlay>
  </AppReadyProvider>
);

const styles = StyleSheet.create({
  overlay: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 180,
    height: 180,
  },
  progressTrack: {
    width: 160,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#EEEEEE',
    marginTop: 28,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: '#000000',
  },
});
