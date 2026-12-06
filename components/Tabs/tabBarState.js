import { useQuery } from "@tanstack/react-query";
import Routes from "../../routes/routes";
import { getCart } from "../../services/cart";

// Screens where the tab bar should be hidden
const HIDDEN_TAB_SCREENS = [Routes.Checkout, Routes.CheckoutThankYou];

// Check if the focused route (following nested navigators, e.g. the Cart
// tab's stack with Checkout inside) is a screen that should hide the tab bar
export function shouldHideTabBar(state) {
  if (!state?.routes?.length) return false;

  const activeRoute = state.routes[state.index ?? state.routes.length - 1];
  if (!activeRoute) return false;

  if (HIDDEN_TAB_SCREENS.includes(activeRoute.name)) {
    return true;
  }

  if (activeRoute.state) {
    return shouldHideTabBar(activeRoute.state);
  }

  return false;
}

// Total quantity in the current cart, for the Cart tab badge
export function useCartItemCount() {
  const { data: currentCart } = useQuery({
    queryKey: ["currentCart"],
    queryFn: async () => {
      try {
        return await getCart();
      } catch (error) {
        return null;
      }
    },
  });

  return currentCart?.lineItems?.reduce((acc, item) => acc + item.quantity, 0) || 0;
}
