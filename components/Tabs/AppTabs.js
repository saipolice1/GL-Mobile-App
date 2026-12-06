// Android (and web): React Navigation's JS bottom tabs with the app's own
// floating pill tab bar. iOS uses the native tab bar — see AppTabs.ios.js.
import * as React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { tabs } from "../../data/tabs/data";
import { theme } from "../../styles/theme";
import { TabBar } from "./Tabs";

const Tab = createBottomTabNavigator();

export function AppTabs() {
  return (
    <Tab.Navigator
      screenOptions={() => ({
        headerShown: false,
        tabBarLabelStyle: {
          fontSize: 11,
        },
        tabBarStyle: {
          backgroundColor: theme.colors.tabBar,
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
  );
}
