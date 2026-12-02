import { Alert } from "react-native";
import Routes from "../../../routes/routes";
import { isSessionExpiredError, friendlyCheckoutError } from "../../../utils/checkoutErrors";
import { STOCK_PROBLEMS, fixStockProblems } from "../../../services/cart";

/** True when the error means the member has to log in again. */
export function isLoginRequiredError(error) {
  return error?.message === "__SESSION_EXPIRED__" || isSessionExpiredError(error);
}

export function showSessionExpiredAlert(navigation) {
  Alert.alert(
    "Session Expired",
    "Your login session has expired. Please log in again to continue.",
    [
      { text: "Cancel", style: "cancel" },
      { text: "Log In", onPress: () => navigation.navigate(Routes.Profile) },
    ]
  );
}

/**
 * Shows the right alert for an error from checkCartStock /
 * prepareCheckoutAndGetRedirect (used by the cart and the checkout details
 * screen): stock problems → offer to update the cart; expired login → log in;
 * anything else → a friendly checkout error. `onCartFixed(cart)` runs after
 * the cart was updated to what's in stock.
 */
export function showCheckoutError(error, { navigation, queryClient, onCartFixed }) {
  if (error?.message === STOCK_PROBLEMS) {
    const lines = error.problems
      .map((p) => (p.available === 0 ? `• ${p.name} — sold out` : `• ${p.name} — only ${p.available} left`))
      .join("\n");
    queryClient.invalidateQueries({ queryKey: ["currentCart"] });
    Alert.alert(
      "Some items are no longer available",
      `${lines}\n\nUpdate your cart to continue to checkout.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Update cart",
          onPress: async () => {
            try {
              const cart = await fixStockProblems(error.problems);
              queryClient.setQueryData(["currentCart"], cart);
              onCartFixed?.(cart);
            } catch (e) {
              queryClient.invalidateQueries({ queryKey: ["currentCart"] });
            }
          },
        },
      ]
    );
    return;
  }
  if (isLoginRequiredError(error)) {
    showSessionExpiredAlert(navigation);
    return;
  }
  console.error("[Checkout] onError:", error?.message, error);
  Alert.alert("Checkout Error", friendlyCheckoutError(error));
}
