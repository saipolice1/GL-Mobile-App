// iOS: Apple's native tab bar (UITabBar via react-native-bottom-tabs), so
// iOS 26+ gets the system Liquid Glass tab bar with the draggable lens and
// older iOS gets the standard translucent bar. Android keeps the custom JS
// pill tab bar — see AppTabs.js.
import * as React from "react";
import { useEffect, useState } from "react";
import { createNativeBottomTabNavigator } from "@bottom-tabs/react-navigation";
import { useNavigation } from "@react-navigation/native";
import { tabs } from "../../data/tabs/data";
import Routes from "../../routes/routes";
import { theme } from "../../styles/theme";
import { shouldHideTabBar, useCartItemCount } from "./tabBarState";

const Tab = createNativeBottomTabNavigator();

// The native navigator can only hide the whole tab bar (no per-screen option),
// so follow the navigation state and hide it while Checkout / CheckoutThankYou
// is focused (same rule as the Android tab bar).
function useHideTabBarOnCheckout() {
  // Rendered directly inside NavigationContainer, so this is the container ref
  const navigation = useNavigation();
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const update = () => setHidden(shouldHideTabBar(navigation.getRootState()));
    if (navigation.isReady?.()) update();
    return navigation.addListener("state", update);
  }, [navigation]);

  return hidden;
}

export function AppTabs() {
  const tabBarHidden = useHideTabBarOnCheckout();
  const cartItemCount = useCartItemCount();
  const cartBadge =
    cartItemCount > 0 ? (cartItemCount > 99 ? "99+" : String(cartItemCount)) : undefined;

  return (
    <Tab.Navigator
      initialRouteName={tabs[0].name}
      tabBarActiveTintColor={theme.colors.tabBarActive}
      tabBarHidden={tabBarHidden}
    >
      {tabs.map((tab) => (
        <Tab.Screen
          options={{
            tabBarIcon: ({ focused }) => ({
              sfSymbol: focused ? tab.sfSymbolFocused : tab.sfSymbol,
            }),
            tabBarBadge: tab.name === Routes.Cart ? cartBadge : undefined,
          }}
          name={tab.name}
          component={tab.component}
          navigationKey={tab.name}
          key={tab.name}
        />
      ))}
    </Tab.Navigator>
  );
}
