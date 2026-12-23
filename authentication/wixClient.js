import { createClient, OAuthStrategy } from "@wix/sdk";
import { products, collections } from "@wix/stores";
import { members } from "@wix/members";
import { currentCartV2, cartV2, orders } from "@wix/ecom";
import { redirects } from "@wix/redirects";
import { applyTobaccoFilter } from "../utils/restrictedProducts";

const clientId = process.env.EXPO_PUBLIC_WIX_CLIENT_ID || "";

const auth = OAuthStrategy({
  clientId,
});

// Wix rejects an expired/revoked refresh token with invalid_grant. Anything else
// (no network yet, timeout, server error) is temporary and must NOT log the member out.
export const isInvalidRefreshToken = (err) => /invalid_grant/i.test(String(err?.message ?? err));

let markRestored;
const sessionRestored = new Promise((resolve) => {
  markRestored = resolve;
});
// Called once by WixSessionProvider when the saved session is back (or there is none)
export const markSessionRestored = () => markRestored();

// The SDK replaces the client's session with a new guest one whenever a request finds
// no valid access token, even if the customer is signed in. Two guards against that:
//  - requests made while the app is starting wait until the saved login is restored
//  - an expired member token is renewed here; a temporary failure fails the request
//    instead of turning the member into a guest
const sdkGetAuthHeaders = auth.getAuthHeaders;
let renewal = null;
auth.getAuthHeaders = async () => {
  await sessionRestored;
  const { accessToken, refreshToken } = auth.getTokens();
  const expired = !accessToken?.value || accessToken.expiresAt < Date.now() / 1000;
  if (refreshToken?.role === "member" && expired) {
    try {
      renewal =
        renewal ||
        auth.renewToken(refreshToken).finally(() => {
          renewal = null;
        });
      const tokens = await renewal;
      // Unless they signed out (or in as someone else) while we were waiting
      if (auth.getTokens().refreshToken?.value === refreshToken.value) auth.setTokens(tokens);
    } catch (err) {
      if (!isInvalidRefreshToken(err)) throw err;
      // The login has really ended: let the SDK continue as a guest
    }
  }
  return sdkGetAuthHeaders();
};

export const wixCient = createClient({
  auth,
  modules: {
    products,
    collections,
    members,
    currentCartV2,
    cartV2,
    redirects,
    orders,
  },
});

// Hide tobacco products everywhere (Google Play policy) — see utils/restrictedProducts.js
applyTobaccoFilter(wixCient);
