import * as Sentry from '@sentry/react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useQueryClient } from '@tanstack/react-query';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { wixCient } from '../../authentication/wixClient';
import { AppReadyProvider, useAppReady } from '../../context/AppReadyContext';
import { cacheProducts, getCachedProducts } from '../../services/productCache';

// Min time the logo is visible after it first appears on screen
const MIN_SHOW_MS = 2800;
// Hard cap — never block longer than this even on very slow networks
const MAX_SHOW_MS = 7000;
const FADE_OUT_MS = 400;

// Module-level: records when IntroOverlay's useEffect first fires (first paint).
// Using a module-level var instead of a ref means remounts don't reset the clock.
let _paintedAt = null;

async function prefetchAllProducts(queryClient) {
  try {
    // Already in RQ memory cache — nothing to do
    if (queryClient.getQueryData(['all-products'])?.length > 0) return;

    // Fresh AsyncStorage cache — hydrate RQ from it (fast path)
    const stored = await getCachedProducts();
    if (stored?.length > 0) {
      queryClient.setQueryData(['all-products'], stored);
      console.log(`✅ Hydrated ${stored.length} products from cache`);
      return;
    }

    // Cold start — fetch all pages from Wix
    let allItems = [];
    let offset = 0;
    while (true) {
      const response = await wixCient.products
        .queryProducts()
        .skip(offset)
        .limit(100)
        .find();
      const items = response?.items || [];
      // rawLength = unfiltered page size (tobacco filter), so paging doesn't stop early
      const pageCount = response?.rawLength ?? items.length;
      if (!pageCount) break;
      allItems = [...allItems, ...items];
      offset += 100;
      if (pageCount < 100 || allItems.length >= 1000) break;
    }
    if (allItems.length > 0) {
      queryClient.setQueryData(['all-products'], allItems);
      await cacheProducts(allItems);
      console.log(`✅ Prefetched ${allItems.length} products`);
    }
  } catch (e) {
    console.log('Prefetch skipped:', e?.message);
  }
}

// Hide the native launch screen once (logo loaded, or fallback timer)
let _splashHidden = false;
function hideSplash() {
  if (_splashHidden) return;
  _splashHidden = true;
  SplashScreen.hideAsync().catch(() => {});
}

const IntroOverlay = ({ children }) => {
  const { markIntroComplete } = useAppReady();
  const queryClient = useQueryClient();
  const [overlayVisible, setOverlayVisible] = useState(true);
  // The progress bar only appears once the logo has drawn, so the logo always comes first
  const [logoReady, setLogoReady] = useState(false);
  const onLogoReady = useCallback(() => {
    setLogoReady(true);
    hideSplash();
  }, []);
  const fade = useRef(new Animated.Value(1)).current;
  const progress = useRef(new Animated.Value(0)).current;
  // Light reflection sweeping across the logo while the app loads
  const shine = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const sweep = Animated.loop(
      Animated.sequence([
        Animated.timing(shine, {
          toValue: 1,
          duration: 2800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(shine, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(1000),
      ])
    );
    sweep.start();
    return () => sweep.stop();
  }, [shine]);
  const fadedOut = useRef(false);
  const minReached = useRef(false);
  const productsReady = useRef(false);

  const doFadeOut = useCallback(() => {
    if (fadedOut.current) return;
    fadedOut.current = true;
    // Complete the progress bar quickly, then fade the overlay out
    Animated.timing(progress, {
      toValue: 1,
      duration: 200,
      useNativeDriver: false,
    }).start(() => {
      Animated.timing(fade, {
        toValue: 0,
        duration: FADE_OUT_MS,
        useNativeDriver: true,
      }).start(() => {
        markIntroComplete();
        setOverlayVisible(false);
      });
    });
  }, []);

  const checkDone = useCallback(() => {
    if (minReached.current && productsReady.current) doFadeOut();
  }, [doFadeOut]);

  useEffect(() => {
    // Keep the native launch screen up until the intro logo has drawn (see the
    // logo's onLoad) so the handover never shows the progress bar without the
    // logo; fall back after a short wait in case onLoad never fires.
    const splashFallback = setTimeout(hideSplash, 600);
    // Only if the logo never reports loading: show the progress bar anyway
    const logoFallback = setTimeout(() => setLogoReady(true), 3000);

    // Capture when the screen was first painted (survives re-runs via _paintedAt guard)
    if (!_paintedAt) _paintedAt = Date.now();

    // ── Progress bar ──────────────────────────────────────────────────────────
    // Moves quickly to 60%, then creeps towards 90% while products load.
    // doFadeOut() completes it to 100% just before the overlay fades.
    Animated.sequence([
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
    ]).start();

    // ── Min timer ─────────────────────────────────────────────────────────────
    // Guarantees logo is visible for MIN_SHOW_MS from the moment it first painted.
    // Accounts for any time already elapsed if this effect re-runs due to a remount.
    const elapsed = Date.now() - _paintedAt;
    const minRemaining = Math.max(MIN_SHOW_MS - elapsed, 400);

    const minTimer = setTimeout(() => {
      minReached.current = true;
      checkDone();
    }, minRemaining);

    // ── Max timer ─────────────────────────────────────────────────────────────
    // Hard cap so a slow network never blocks the user indefinitely.
    const maxTimer = setTimeout(() => {
      productsReady.current = true;
      checkDone();
    }, Math.max(MAX_SHOW_MS - elapsed, minRemaining + 500));

    // ── Product prefetch ──────────────────────────────────────────────────────
    // Runs in background. When done, signals productsReady so the intro can end
    // as soon as the min time is also up — no skeleton on first search.
    prefetchAllProducts(queryClient).then(() => {
      productsReady.current = true;
      checkDone();
    });

    return () => {
      clearTimeout(splashFallback);
      clearTimeout(logoFallback);
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
    };
  }, [checkDone]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {overlayVisible && (
        <Animated.View style={[StyleSheet.absoluteFill, styles.overlay, { opacity: fade }]}>
          <View style={styles.logoWrap}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.logo}
              resizeMode="contain"
              fadeDuration={0}
              onLoad={onLogoReady}
              onError={() => {
                onLogoReady();
                Sentry.captureMessage('AppIntro: logo image failed to load', { level: 'warning' });
              }}
            />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.shine,
                {
                  transform: [
                    { translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-170, 250] }) },
                    { rotate: '20deg' },
                  ],
                },
              ]}
            >
              <LinearGradient
                colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.5)', 'rgba(255,255,255,0)']}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          </View>
          <View style={[styles.progressTrack, { opacity: logoReady ? 1 : 0 }]}>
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
  // Clips the shine band to the logo square
  logoWrap: {
    width: 180,
    height: 180,
    overflow: 'hidden',
  },
  shine: {
    position: 'absolute',
    top: -40,
    left: 0,
    width: 90,
    height: 260,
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
