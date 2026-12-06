// Custom JS tab bar — used on Android (and web) only. iOS uses the native
// UITabBar (system Liquid Glass on iOS 26+), see AppTabs.ios.js.
import * as React from "react";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Keyboard,
  PanResponder,
  Text,
  TouchableOpacity,
  View,
  StyleSheet,
} from "react-native";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { theme } from "../../styles/theme";
import { IS_SMALL_PHONE } from "../../utils/responsive";
import { shouldHideTabBar, useCartItemCount } from "./tabBarState";

const ScreenWidth = Dimensions.get("window").width;

// Floating pill tab bar sizing (tighter on small phones)
const TAB_HEIGHT = IS_SMALL_PHONE ? 46 : 52;
const TAB_PADDING_H = IS_SMALL_PHONE ? 4 : 8;

export const TabBar = ({ state, descriptors, navigation }) => {
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const insets = useSafeAreaInsets();

  // Inner width of the pill (measured on layout) used to size/position the blob
  const [barWidth, setBarWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;
  const scaleX = useRef(new Animated.Value(1)).current;
  const hasPositioned = useRef(false);
  // Per-tab scale for the "magnify on touch" effect
  const pressScales = useRef(state.routes.map(() => new Animated.Value(1))).current;
  // Lens "lift" while a finger is on the bar
  const lensScale = useRef(new Animated.Value(1)).current;

  const magnify = (index, toValue) => {
    if (!pressScales[index]) return;
    Animated.spring(pressScales[index], {
      toValue,
      friction: 6,
      tension: 160,
      useNativeDriver: true,
    }).start();
  };

  const tabWidth = barWidth > 0 ? barWidth / state.routes.length : 0;

  // ── Hold & drag lens (like the iOS tab bar) ───────────────────────────────
  // Touch the bar: the lens lifts and jumps to that tab, magnifying it. Drag:
  // it follows the finger tab by tab. Release: go to the tab under the finger.
  // Refs keep the gesture handlers (created once) in sync with each render.
  const pillRef = useRef(null);
  const pillX = useRef(0);
  const hoverIndex = useRef(-1);
  const live = useRef({});
  live.current = { state, navigation, tabWidth };

  const lensXFor = (index) => index * live.current.tabWidth - TAB_PADDING_H / 2;

  const moveLens = (index) => {
    Animated.spring(translateX, {
      toValue: lensXFor(index),
      friction: 9,
      tension: 140,
      useNativeDriver: true,
    }).start();
  };

  const liftLens = (toValue) => {
    Animated.spring(lensScale, { toValue, friction: 6, tension: 160, useNativeDriver: true }).start();
  };

  const indexAt = (pageX) => {
    const { state: s, tabWidth: w } = live.current;
    if (!w) return s.index;
    const i = Math.floor((pageX - pillX.current - 8) / w);
    return Math.max(0, Math.min(s.routes.length - 1, i));
  };

  const goToTab = (index) => {
    const { state: s, navigation: nav } = live.current;
    const route = s.routes[index];
    if (!route) return;
    const event = nav.emit({ type: "tabPress", target: route.key });
    if (s.index !== index && !event.defaultPrevented) {
      nav.navigate(route.name);
    } else {
      moveLens(s.index); // stayed on the same tab — put the lens back
    }
  };

  const hover = (index) => {
    if (index === hoverIndex.current) return;
    if (hoverIndex.current >= 0) magnify(hoverIndex.current, 1);
    hoverIndex.current = index;
    magnify(index, MAGNIFY_SCALE);
    moveLens(index);
  };

  const endHover = (navigate) => {
    const index = hoverIndex.current;
    hoverIndex.current = -1;
    if (index >= 0) magnify(index, 1);
    liftLens(1);
    if (navigate && index >= 0) goToTab(index);
    else moveLens(live.current.state.index);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderGrant: (_, g) => {
        liftLens(LENS_LIFT);
        hover(indexAt(g.x0));
      },
      onPanResponderMove: (_, g) => hover(indexAt(g.moveX)),
      onPanResponderRelease: () => endHover(true),
      onPanResponderTerminate: () => endHover(false),
      onPanResponderTerminationRequest: () => false,
    })
  ).current;

  // Slide the highlight blob to the active tab with a little "stretch"
  useEffect(() => {
    if (!tabWidth) return;

    const targetX = state.index * tabWidth - TAB_PADDING_H / 2;

    // First measurement: jump straight to the active tab without animating
    if (!hasPositioned.current) {
      translateX.setValue(targetX);
      hasPositioned.current = true;
      return;
    }

    Animated.parallel([
      Animated.spring(translateX, {
        toValue: targetX,
        friction: 9,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(scaleX, {
          toValue: 1.25,
          duration: 110,
          useNativeDriver: true,
        }),
        Animated.spring(scaleX, {
          toValue: 1,
          friction: 7,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [state.index, tabWidth]);

  // Check if we should hide tabs (e.g., during checkout)
  const hideTabBar = shouldHideTabBar(state);

  // Total items in cart
  const cartItemCount = useCartItemCount();

  const keyboardDidShow = () => {
    setKeyboardVisible(true);
  };

  const keyboardDidHide = () => {
    setKeyboardVisible(false);
  };

  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      "keyboardDidShow",
      keyboardDidShow,
    );
    const keyboardDidHideListener = Keyboard.addListener(
      "keyboardDidHide",
      keyboardDidHide,
    );

    return () => {
      keyboardDidHideListener.remove();
      keyboardDidShowListener.remove();
    };
  }, []);

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        display: keyboardVisible || hideTabBar ? "none" : "flex",
        backgroundColor: "transparent",
        paddingHorizontal: 16,
        paddingTop: 6,
        paddingBottom: Math.max(insets.bottom, 10),
      }}
    >
      <View
        ref={pillRef}
        style={tabStyles.pill}
        onLayout={(e) => {
          setBarWidth(e.nativeEvent.layout.width - 16);
          pillRef.current?.measureInWindow((x) => {
            pillX.current = x;
          });
        }}
        {...panResponder.panHandlers}
      >
        {barWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              tabStyles.blob,
              {
                width: tabWidth + TAB_PADDING_H,
                transform: [{ translateX }, { scaleX }, { scale: lensScale }],
              },
            ]}
          />
        )}
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label =
            options.tabBarLabel !== undefined
              ? options.tabBarLabel
              : options.title !== undefined
                ? options.title
                : route.name;

          const icon = options.tabBarIcon;
          const isFocused = state.index === index;
          const isCartTab = route.name === 'Cart';

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: "tabLongPress",
              target: route.key,
            });
          };
          return (
            <TouchableOpacity
              key={index}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel || `${label} tab`}
              testID={options.tabBarButtonTestID}
              activeOpacity={1}
              // Finger touches go to the bar's pan responder (hold & drag lens);
              // onPress still serves screen-reader activation
              onPress={onPress}
              onLongPress={onLongPress}
              style={tabStyles.tabItem}
            >
              <Animated.View
                style={[
                  tabStyles.tabInner,
                  pressScales[index] && { transform: [{ scale: pressScales[index] }] },
                ]}
              >
                <View style={{ position: 'relative' }}>
                  <Icon
                    size={ScreenWidth * 0.06}
                    source={icon}
                    color={isFocused ? theme.colors.tabBarActive : theme.colors.text}
                  />
                  {isCartTab && cartItemCount > 0 && (
                    <View style={tabStyles.badge}>
                      <Text style={tabStyles.badgeText}>
                        {cartItemCount > 99 ? '99+' : cartItemCount}
                      </Text>
                    </View>
                  )}
                </View>
                <Text
                  style={{
                    color: isFocused ? theme.colors.tabBarActive : theme.colors.text,
                    fontSize: 11,
                    fontWeight: isFocused ? '600' : '400',
                  }}
                >
                  {label}
                </Text>
              </Animated.View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

// The selection bubble sticks out a little above and below the pill
const LENS_OVERHANG = 6;
const LENS_RADIUS = TAB_HEIGHT / 2 + LENS_OVERHANG;
// While a finger is on the bar the lens bubble grows (the icons keep their size)
const MAGNIFY_SCALE = 1;
const LENS_LIFT = 1.25;
const PILL_RADIUS = 32;

const tabStyles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    borderRadius: PILL_RADIUS,
    overflow: 'visible',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minWidth: IS_SMALL_PHONE ? 0 : 66,
    height: TAB_HEIGHT,
    paddingHorizontal: IS_SMALL_PHONE ? 4 : 8,
  },
  // Lens-like selection bubble: overhangs the pill. No elevation — on Android
  // it would draw the bubble above the icons — so a fine border gives the edge instead.
  blob: {
    position: 'absolute',
    left: 8,
    top: 8 - LENS_OVERHANG,
    height: TAB_HEIGHT + LENS_OVERHANG * 2,
    borderRadius: LENS_RADIUS,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.10)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -10,
    backgroundColor: theme.colors.accent,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: theme.colors.textLight,
    fontSize: 10,
    fontWeight: '700',
  },
});
