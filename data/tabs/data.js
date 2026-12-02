import { HomeScreen } from "../../screens/home/HomeScreen";
import { StoreScreen } from "../../screens/store/StoreScreen";
import { SearchScreen } from "../../screens/search/SearchScreen";
import { ChatScreen } from "../../screens/chat/ChatScreen";
import { CartScreen } from "../../screens/store/cart/CartScreen";
import { MemberAreaScreen } from "../../screens/members/MemberAreaScreen/MemberAreaScreen";
import Routes from "../../routes/routes";

// icon: Material Community icon for the Android/web JS tab bar
// sfSymbol / sfSymbolFocused: SF Symbols for the native iOS tab bar
export const tabs = [
  {
    name: Routes.Home,
    component: HomeScreen,
    icon: "home-outline",
    sfSymbol: "house",
    sfSymbolFocused: "house.fill",
  },
  {
    name: Routes.Search,
    component: SearchScreen,
    icon: "magnify",
    sfSymbol: "magnifyingglass",
    sfSymbolFocused: "magnifyingglass",
  },
  {
    name: Routes.Chat,
    component: ChatScreen,
    icon: "chat-outline",
    sfSymbol: "bubble.left",
    sfSymbolFocused: "bubble.left.fill",
  },
  {
    name: Routes.Profile,
    component: MemberAreaScreen,
    icon: "account-outline",
    sfSymbol: "person",
    sfSymbolFocused: "person.fill",
  },
  {
    name: Routes.Cart,
    component: CartScreen,
    icon: "cart-outline",
    sfSymbol: "cart",
    sfSymbolFocused: "cart.fill",
  },
];
