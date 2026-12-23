import * as Sentry from "@sentry/react-native";
import * as SecureStore from "expo-secure-store";
import { isInvalidRefreshToken, wixCient } from "./wixClient";

// Refresh the Wix session after it expired or was revoked, and persist the new
// tokens so the next launch doesn't restore the dead session.
// Throws '__SESSION_EXPIRED__' when a member's refresh token is no longer valid.
export async function refreshWixSession() {
  const currentTokens = wixCient.auth.getTokens();
  let newTokens;
  if (currentTokens?.refreshToken) {
    try {
      newTokens = await wixCient.auth.renewToken(currentTokens.refreshToken);
    } catch (renewErr) {
      // No network, timeout or server error: the login is still good, so keep it
      if (!isInvalidRefreshToken(renewErr)) throw renewErr;
      // Refresh token itself is expired (>2 weeks inactive) or revoked — clear stored session
      console.log('[Checkout] renewToken failed, session fully expired:', renewErr?.message);
      Sentry.captureException(renewErr, { tags: { step: 'renewToken' } });
      try { await SecureStore.deleteItemAsync('wixSession'); } catch (_) {}
      throw new Error('__SESSION_EXPIRED__');
    }
  } else {
    newTokens = await wixCient.auth.generateVisitorTokens();
  }
  wixCient.auth.setTokens(newTokens);
  try {
    await SecureStore.setItemAsync(
      'wixSession',
      JSON.stringify({ tokens: newTokens, clientId: process.env.EXPO_PUBLIC_WIX_CLIENT_ID || '' })
    );
  } catch (_) {}
  return newTokens;
}
