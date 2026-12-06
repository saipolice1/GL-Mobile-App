import { Platform } from "react-native";

// Vertical space reserved at the bottom of scrollable screens so content
// isn't hidden behind the tab bar.
// - Android: the floating JS pill tab bar (components/Tabs/Tabs.js).
// - iOS: the native tab bar. Screens are laid out full-height underneath it
//   (content scrolls behind the glass), so reserve its height: 49pt bar +
//   34pt home indicator on Face ID iPhones (~83pt; the iOS 26 floating bar
//   is about the same), plus a little breathing room.
export const TAB_BAR_CLEARANCE = Platform.OS === "ios" ? 90 : 108;
