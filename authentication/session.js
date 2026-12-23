import * as SecureStore from "expo-secure-store";
import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { View } from "react-native";
import "react-native-gesture-handler";
import { ActivityIndicator } from "react-native-paper";
import "react-native-url-polyfill/auto";
import { wixCient } from "./wixClient";

/**
 * @type {React.Context<{
 *  session: import("@wix/sdk").Tokens,
 * setSession: (session: import("@wix/sdk").Tokens) => Promise<void>,
 * newVisitorSession: () => Promise<void> }>}
 */
const WixSessionContext = React.createContext(undefined);

// Cached screens that belong to one customer, dropped when they sign out
const PRIVATE_QUERIES = [
  "my-orders",
  "order-details",
  "order",
  "quickReorder",
  "currentMember",
  "back-in-stock-subscriptions",
];

// "member" or "visitor" — Wix puts the role on the refresh token
const tokenRole = (tokens) => tokens?.refreshToken?.role;

// Wix rejects an expired/revoked refresh token with invalid_grant. Anything else
// (no network yet, timeout, server error) is temporary and must NOT log the member out.
const isInvalidRefreshToken = (err) => /invalid_grant/i.test(String(err?.message ?? err));

export function WixSessionProvider(props) {
  const [session, setSessionState] = React.useState(null);
  const [sessionLoading, setSessionLoading] = React.useState(true);
  const [sessionError, setSessionError] = React.useState(null);
  const queryClient = useQueryClient();
  const lastRole = React.useRef(undefined);

  const setSession = React.useCallback(
    async (tokens) => {
      try {
        wixCient.auth.setTokens(tokens);
        await SecureStore.setItemAsync(
          "wixSession",
          JSON.stringify({ tokens, clientId: props.clientId }),
        );
        const role = tokenRole(tokens);
        if (lastRole.current === "member" && role !== "member") {
          PRIVATE_QUERIES.forEach((key) => queryClient.removeQueries({ queryKey: [key] }));
        }
        setSessionState(tokens);
        setSessionLoading(false);
        setSessionError(null);
        // Logged in or out: the cart (and anything identity-based) now belongs to a
        // different visitor/member — refetch it instead of showing the old one
        if (lastRole.current !== undefined && lastRole.current !== role) {
          queryClient.invalidateQueries({ queryKey: ["currentCart"] });
        }
        lastRole.current = role;
      } catch (error) {
        console.error("Error setting session:", error);
        setSessionError(error);
        setSessionLoading(false);
      }
    },
    [props.clientId, queryClient],
  );

  const newVisitorSession = React.useCallback(async () => {
    try {
      setSessionState(null);
      setSessionLoading(true);
      console.log("=== VISITOR TOKEN START ===");
      console.log("Client ID:", process.env.EXPO_PUBLIC_WIX_CLIENT_ID || "(empty)");
      const tokens = await wixCient.auth.generateVisitorTokens();
      console.log("=== VISITOR TOKEN SUCCESS ===");
      console.log("accessToken:", tokens?.accessToken ? "EXISTS" : "MISSING");
      await setSession(tokens);
    } catch (error) {
      console.error("=== VISITOR TOKEN FAILED ===");
      console.error("Error message:", error?.message || error);
      console.error("Error status:", error?.status || error?.response?.status);
      console.error("Full error:", JSON.stringify(error, null, 2));
      setSessionError(error);
      setSessionLoading(false);
    }
  }, [wixCient.auth, setSession]);

  React.useEffect(() => {
    setSessionLoading(true);
    console.log("=== WixSessionProvider: Starting session initialization ===");
    
    const restoreSession = async () => {
      try {
        // Check if we need to clear corrupted session (one-time fix)
        const sessionCleared = await SecureStore.getItemAsync("sessionCleared_v2");
        if (!sessionCleared) {
          console.log("Clearing potentially corrupted session (one-time fix)...");
          await SecureStore.deleteItemAsync("wixSession");
          await SecureStore.setItemAsync("sessionCleared_v2", "true");
        }
        
        const sessionStr = await SecureStore.getItemAsync("wixSession");
        console.log("Stored session exists:", !!sessionStr);
        
        if (sessionStr) {
          const storedSession = JSON.parse(sessionStr);
          console.log("Stored session clientId:", storedSession.clientId);
          console.log("Current clientId:", props.clientId);
          console.log("Has refreshToken (member):", !!storedSession.tokens?.refreshToken);
          console.log("Has accessToken:", !!storedSession.tokens?.accessToken);
          
          // Check if client ID matches
          if (storedSession.clientId === props.clientId && storedSession.tokens) {
            console.log("Restoring saved session...");
            
            // Check if it's a member token (has refreshToken) or visitor token
            if (storedSession.tokens.refreshToken) {
              console.log("Found member session, refreshing tokens proactively...");
              try {
                const freshTokens = await wixCient.auth.renewToken(storedSession.tokens.refreshToken);
                await setSession(freshTokens);
                console.log("Member session refreshed successfully");
                return;
              } catch (renewErr) {
                if (!isInvalidRefreshToken(renewErr)) {
                  // Temporary failure (e.g. no network yet on app start) — keep the saved
                  // session; the SDK refreshes the access token on the next request
                  console.log("Token refresh failed temporarily, keeping saved session:", renewErr?.message);
                  await setSession(storedSession.tokens);
                  return;
                }
                // Refresh token expired (>2 weeks inactive) or revoked — clear and fall back to visitor
                console.log("Refresh token no longer valid, clearing session:", renewErr?.message);
                await SecureStore.deleteItemAsync("wixSession");
                // Fall through to newVisitorSession()
              }
            } else {
              console.log("Found visitor session, creating fresh one...");
            }
          } else {
            console.log("Client ID mismatch, clearing old session");
            await SecureStore.deleteItemAsync("wixSession");
          }
        }
        
        // No valid member session, create visitor session
        console.log("Creating new visitor session...");
        await newVisitorSession();
      } catch (error) {
        console.error("Failed to restore session:", error);
        // Try to create visitor session as fallback
        try {
          await newVisitorSession();
        } catch (visitorError) {
          console.error("Failed to create visitor session:", visitorError);
          setSessionError(visitorError);
          setSessionLoading(false);
        }
      }
    };
    
    restoreSession();
      
  }, [newVisitorSession, props.clientId]);

  // Logged in = member tokens (visitor tokens have a refresh token too, role "visitor")
  // This must be before any conditional returns to follow Rules of Hooks
  const isLoggedIn = React.useMemo(() => {
    return !!session?.accessToken && tokenRole(session) === "member";
  }, [session]);

  if (!session && sessionLoading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // Fallback: if there's an error or no session after timeout, show children anyway
  // This allows the app to function in a limited capacity while Wix auth is unavailable
  if (!session && sessionError) {
    console.warn("Wix session failed to initialize, proceeding without authentication");
  }

  return (
    <WixSessionContext.Provider
      value={{
        session,
        setSession,
        sessionLoading,
        setSessionLoading,
        newVisitorSession,
        isLoggedIn,
      }}
    >
      {props.children}
    </WixSessionContext.Provider>
  );
}

export function useWixSession() {
  const context = React.useContext(WixSessionContext);
  if (context === undefined) {
    throw new Error("useWixSession must be used within a WixSessionProvider");
  }
  return context;
}
