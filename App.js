import "./polyfills";

import * as Sentry from "@sentry/react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Constants from "expo-constants";
import * as Linking from "expo-linking";
import * as Updates from "expo-updates";
import * as SplashScreen from "expo-splash-screen";
import * as React from "react";
import { useEffect } from "react";
import "react-native-gesture-handler";
import { PaperProvider, MD3LightTheme } from "react-native-paper";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "react-native-url-polyfill/auto";
import { LoginHandler } from "./authentication/LoginHandler";
import { MemberHandler } from "./authentication/MemberHandler";
import { WixSessionProvider } from "./authentication/session";
import { initializeAuthSession } from "./authentication/wixSystemLogin";
import { TabBar } from "./components/Tabs/Tabs";
import { AppErrorBoundary } from "./components/ErrorBoundary/AppErrorBoundary";
import { AgeVerification } from "./components/AgeVerification/AgeVerification";
import { AppIntroScreen } from "./components/AppIntro/AppIntroScreen";
import { tabs } from "./data/tabs/data";
import { theme as appTheme } from "./styles/theme";
import { NotificationProvider } from "./context/NotificationContext";
import { NotificationPermissionBanner } from "./components/Notifications/NotificationPermissionBanner";
import { trackAppOpen } from "./services/visitorTracking";
import { scheduleCartReminder, cancelCartReminder } from "./services/notifications";
import { AppState } from "react-native";
import Routes from "./routes/routes";
import { ForceUpdateModal } from "./components/ForceUpdate/ForceUpdateModal";
import { fetchAppConfig, isVersionBelowMinimum } from "./utils/versionCheck";

Sentry.init({
  dsn: "https://1bab95c91db12ee3fc36ab9a8775a677@o4511035626160128.ingest.us.sentry.io/4511035635400704",
  tracesSampleRate: 0.2,
});

// Keep splash screen visible until app is ready (age check, etc.)
SplashScreen.preventAutoHideAsync().catch(() => {});

// Initialize WebBrowser auth session on app startup
initializeAuthSession();

const Tab = createBottomTabNavigator();
const queryClient = new QueryClient();

// Deep links. Paths stay under /store to match the URLs handed to Wix (e.g.
// thankYouPageUrl = <scheme>://store/checkout/thank-you?orderId=...). There is
// no "Store" tab — checkout and the thank-you page live in the Cart tab's stack.
const linking = {
  prefixes: [Linking.createURL("/")],
  config: {
    screens: {
      [Routes.Cart]: {
        path: "store",
        screens: {
          [Routes.CheckoutThankYou]: "checkout/thank-you",
          CartView: "cart",
          [Routes.Product]: "products/product",
        },
      },
      [Routes.Profile]: {
        screens: {
          [Routes.OrderDetails]: "orders/:orderId",
        },
      },
    },
  },
};

// Grafton Liquor Navigation Theme - Clean Uber Eats Style
const GraftonNavigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: appTheme.colors.secondary,      // Black
    background: appTheme.colors.background,  // White
    card: appTheme.colors.background,        // White
    text: appTheme.colors.text,              // Black
    border: appTheme.colors.border,          // Light gray
    notification: appTheme.colors.accent,    // Green
  },
};

// Grafton Liquor Paper Theme - Light Theme
const GraftonPaperTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: appTheme.colors.secondary,           // Black
    secondary: appTheme.colors.accent,            // Green
    background: appTheme.colors.background,       // White
    surface: appTheme.colors.surface,             // Light gray
    surfaceVariant: appTheme.colors.surfaceVariant,
    onPrimary: appTheme.colors.textLight,         // White on black
    onSecondary: appTheme.colors.textLight,       // White on green
    onSurface: appTheme.colors.text,              // Black
    onSurfaceVariant: appTheme.colors.textSecondary,
    outline: appTheme.colors.border,
    elevation: {
      level0: 'transparent',
      level1: appTheme.colors.surface,
      level2: appTheme.colors.surfaceVariant,
    },
  },
};

function App() {
  // System fonts are used - no custom font loading needed
  const clientId = process.env.EXPO_PUBLIC_WIX_CLIENT_ID || "";
  const navigationRef = React.useRef(null);
  // Store a deep-link action to execute once NavigationContainer is ready
  const pendingNavigationRef = React.useRef(null);

  // Eager OTA update check — download and reload immediately if update available
  useEffect(() => {
    if (__DEV__) return;
    async function applyUpdateIfAvailable() {
      try {
        const check = await Updates.checkForUpdateAsync();
        if (check.isAvailable) {
          await Updates.fetchUpdateAsync();
          await Updates.reloadAsync();
        }
      } catch (_) {}
    }
    applyUpdateIfAvailable();
  }, []);

  // Track app open for Wix visitor alerts
  useEffect(() => {
    trackAppOpen();
  }, []);

  // Cart reminder — schedule a local notification when the app is backgrounded
  // with items still in the cart, and cancel it when the user comes back.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background') {
        const cart = queryClient.getQueryData(['currentCart']);
        const itemCount =
          cart?.lineItems?.reduce((sum, item) => sum + (item.quantity || 0), 0) || 0;
        if (itemCount > 0) {
          scheduleCartReminder(itemCount);
        }
      } else if (nextState === 'active') {
        cancelCartReminder();
      }
    });
    return () => subscription.remove();
  }, []);

  // ── Force-update gate ──────────────────────────────────────────────────────
  const [updateConfig, setUpdateConfig] = React.useState(null);

  useEffect(() => {
    fetchAppConfig().then((config) => {
      if (!config) return; // endpoint unreachable — fail open
      const currentVersion = Constants.expoConfig?.version ?? '0.0.0';
      if (isVersionBelowMinimum(currentVersion, config.minimumVersion)) {
        setUpdateConfig(config);
      }
    });
  }, []);
  // ──────────────────────────────────────────────────────────────────────────

  // Navigate to Order Details from anywhere in the app
  const navigateToOrder = React.useCallback((orderId, orderNumber) => {
    if (!navigationRef.current) return;
    navigationRef.current.navigate(Routes.Profile, {
      screen: Routes.OrderDetails,
      params: { orderId, orderNumber },
    });
  }, []);

  // Handle notification taps - navigate to appropriate screen
  const handleNotificationTap = React.useCallback((data) => {
    if (data?.type === 'order_update') {
      const { orderId, orderNumber } = data;
      if (navigationRef.current?.isReady()) {
        navigateToOrder(orderId, orderNumber);
      } else {
        // App not mounted yet - store and execute on ready
        pendingNavigationRef.current = () => navigateToOrder(orderId, orderNumber);
      }
    } else if (data?.type === 'promo') {
      navigationRef.current?.navigate(Routes.Home);
    } else if (data?.type === 'cart_reminder') {
      navigationRef.current?.navigate(Routes.Cart);
    }
  }, [navigateToOrder]);

  // Consume any pending deep link once NavigationContainer is ready
  const handleNavigationReady = React.useCallback(() => {
    if (pendingNavigationRef.current) {
      pendingNavigationRef.current();
      pendingNavigationRef.current = null;
    }
  }, []);

  return (
    <AppErrorBoundary>
      <SafeAreaProvider>
        <PaperProvider theme={GraftonPaperTheme}>
          {/* Force-update gate — renders above everything else when active */}
          <ForceUpdateModal
            visible={!!updateConfig}
            iosUrl={updateConfig?.iosUrl}
            androidUrl={updateConfig?.androidUrl}
          />
          <QueryClientProvider client={queryClient}>
            <NotificationProvider onNotificationTap={handleNotificationTap}>
              <WixSessionProvider clientId={clientId}>
                <MemberHandler>
                  <AppIntroScreen>
                  <AgeVerification>
                    <LoginHandler>
                    <NavigationContainer
                      ref={navigationRef}
                      theme={GraftonNavigationTheme}
                      onReady={handleNavigationReady}
                      // React Navigation 7 no longer lets navigate() reach a screen inside a
                      // nested navigator by name (e.g. navigate(Routes.Checkout) or
                      // navigate(Routes.OrderDetails) from another stack). The app relies on
                      // that, so keep the v6 behaviour.
                      navigationInChildEnabled
                      linking={linking}
                    >
                      <Tab.Navigator
                        screenOptions={() => ({
                          headerShown: false,
                          tabBarLabelStyle: {
                            fontSize: 11,
                          },
                          tabBarStyle: {
                            backgroundColor: appTheme.colors.tabBar,
                          },
                          tabBarHideOnKeyboard: true,
                        })}
                        initialRouteName={tabs[0].name}
                        tabBar={(props) => <TabBar {...props} />}
                      >
                        {tabs.map((tab) => (
                          <Tab.Screen
                            options={{
                              tabBarIcon: tab.icon,
                            }}
                            name={tab.name}
                            component={tab.component}
                            navigationKey={tab.name}
                            key={tab.name}
                          />
                        ))}
                      </Tab.Navigator>
                    </NavigationContainer>
                  </LoginHandler>
                </AgeVerification>
                  </AppIntroScreen>
              </MemberHandler>
              </WixSessionProvider>
              <NotificationPermissionBanner />
            </NotificationProvider>
          </QueryClientProvider>
        </PaperProvider>
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}

export default Sentry.wrap(App);
