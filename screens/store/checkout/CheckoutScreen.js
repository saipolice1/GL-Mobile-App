import * as React from "react";
import { useRef, useState, useEffect } from "react";
import { Platform, Keyboard, View, Text, TouchableOpacity } from "react-native";
import { WebView } from "react-native-webview";
import { SimpleContainer } from "../../../components/Container/SimpleContainer";
import { LoadingIndicator } from "../../../components/LoadingIndicator/LoadingIndicator";
import { styles } from "../../../styles/store/checkout/checkout-screen/styles";
import { theme } from "../../../styles/theme";
import Routes from "../../../routes/routes";
import { isBlockedWebUrl } from "../../../utils/restrictedProducts";

export function CheckoutScreen({ navigation, route }) {
  const { redirectSession, cameFrom } = route?.params || {};

  // All hooks must be declared before any early return
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const webviewRef = useRef(null);

  const goBack = () => {
    webviewRef.current?.stopLoading();
    // From the cart stack (CartView / CheckoutDetails) just step back.
    if (cameFrom && cameFrom !== "CartView" && cameFrom !== Routes.CheckoutDetails) {
      navigation.navigate(cameFrom);
    } else {
      navigation.goBack();
    }
  };

  // Missing checkout session: send the user back to the native cart.
  // Navigating inside an effect (not during render) keeps hook order stable.
  useEffect(() => {
    if (!redirectSession) {
      navigation.navigate(Routes.Cart);
    }
  }, [redirectSession, navigation]);

  // Keyboard show/hide: inject scroll nudge (no container resize!)
  useEffect(() => {
    const nudgeScript = `
      (function() {
        function nudge() {
          document.documentElement.style.height = 'auto';
          document.body.style.height = 'auto';
          document.body.style.webkitTransform = 'translateZ(0)';
          try { window.dispatchEvent(new Event('resize')); } catch(e) {}
          var y = window.scrollY || document.documentElement.scrollTop || 0;
          window.scrollTo(0, y + 1);
          window.scrollTo(0, y);
        }
        setTimeout(nudge, 60);
        setTimeout(nudge, 300);
        setTimeout(nudge, 700);
      })();
      true;
    `;

    // Use keyboardDidHide so the nudge fires after the animation fully completes
    const hideEvent = "keyboardDidHide";
    const hideSub = Keyboard.addListener(hideEvent, () => {
      webviewRef.current?.injectJavaScript(nudgeScript);
    });

    let showSub;
    if (Platform.OS === "ios") {
      showSub = Keyboard.addListener("keyboardWillShow", () => {
        setTimeout(() => {
          webviewRef.current?.injectJavaScript(nudgeScript);
        }, 200);
      });
    }

    return () => {
      hideSub.remove();
      showSub?.remove();
    };
  }, []);

  if (!redirectSession) {
    return null;
  }

  // Always use mobile content mode
  const contentMode = "mobile";

  // Viewport script with viewport-fit=cover
  const viewportScript = `
    (function() {
      var meta = document.querySelector('meta[name="viewport"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'viewport';
        document.head.appendChild(meta);
      }
      meta.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
    })();
    true;
  `;

  // Post-load script: safe-area padding + reflow nudge on focus transitions
  const postLoadScript = `
(function() {
  if (window.__RN_CHECKOUT_FIXES_INSTALLED__) return true;
  window.__RN_CHECKOUT_FIXES_INSTALLED__ = true;

  var style = document.getElementById('rn-checkout-fixes');
  if (!style) {
    style = document.createElement('style');
    style.id = 'rn-checkout-fixes';
    document.head.appendChild(style);
  }
  style.textContent =
    'html, body { background:#fff !important; overflow-x:hidden !important; }' +
    'body { min-height:120vh; padding-bottom: calc(env(safe-area-inset-bottom) + 24px) !important; }' +
    'form { padding-top: 8px !important; }' +
    'h1, h2, h3 { margin-top: 8px !important; }';

  function getScroller() {
    var selectors = [
      '[data-hook="checkout-layout"]',
      '[data-hook="checkout-root"]',
      'main[role="main"]',
      'div[data-hook="checkout-container"]'
    ];
    for (var i = 0; i < selectors.length; i++) {
      var el = document.querySelector(selectors[i]);
      if (el && el.scrollHeight > el.clientHeight) {
        return el;
      }
    }
    return window;
  }

  function nudge() {
    // Normalize heights so nothing is stuck at a smaller 100vh
    document.documentElement.style.height = 'auto';
    document.documentElement.style.minHeight = '120vh';
    document.body.style.height = 'auto';
    document.body.style.minHeight = '120vh';

    var scroller = getScroller();
    document.body.style.webkitTransform = 'translateZ(0)';

    if (scroller === window) {
      var y = window.scrollY || document.documentElement.scrollTop || 0;
      window.scrollTo(0, y + 1);
      window.scrollTo(0, y);
    } else {
      var y2 = scroller.scrollTop || 0;
      scroller.scrollTop = y2 + 1;
      scroller.scrollTop = y2;
    }

    // Some layouts only refresh on resize
    try {
      window.dispatchEvent(new Event('resize'));
    } catch (e) {}
  }

  document.addEventListener('focusin', function() {
    setTimeout(nudge, 60);
    setTimeout(nudge, 250);
    setTimeout(nudge, 500);
  }, true);

  document.addEventListener('focusout', function() {
    setTimeout(nudge, 60);
    setTimeout(nudge, 250);
    setTimeout(nudge, 600);
  }, true);

  setTimeout(nudge, 300);
  window.scrollTo(0, 0);

  return true;
})();
true;
`;
  const loadWebView = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <WebView
        style={[styles.container, { backgroundColor: '#fff' }]}
        containerStyle={{ backgroundColor: '#fff' }}
        setSupportMultipleWindows={false}
        ref={webviewRef}
        contentMode={contentMode}
        source={{ uri: redirectSession?.fullUrl }}
        onLoadEnd={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setLoadError(true);
        }}
        onShouldStartLoadWithRequest={(request) => {
            const url = request.url || '';

            // Intercept Wix cart URL — navigate back to native cart instead
            const isCartUrl =
              /graftonliquor\.co\.nz\/cart(\?.*)?$/.test(url) ||
              /graftonliquor\.co\.nz\/store\/cart(\?.*)?$/.test(url);
            if (isCartUrl) {
              navigation.navigate(Routes.Cart);
              return false; // block WebView from following the link
            }

            // Don't let the checkout browse out to the website's store pages (tobacco policy)
            if (isBlockedWebUrl(url)) return false;

            // Intercept the thank-you deep link after external payment (e.g. AfterPay).
            // When Wix redirects to the thankYouPageUrl (graftonliquor:// or exp:// in dev),
            // the WebView cannot render a deep link as a web page and shows an error.
            // We catch it here and navigate natively instead.
            if (url.includes('/store/checkout/thank-you')) {
              const orderIdMatch = url.match(/[?&]orderId=([^&]+)/);
              const orderId = orderIdMatch ? decodeURIComponent(orderIdMatch[1]) : undefined;
              navigation.navigate(Routes.CheckoutThankYou, { orderId });
              return false;
            }

            return true;
          }}
        injectedJavaScriptBeforeContentLoaded={viewportScript}
        injectedJavaScript={postLoadScript}
        scalesPageToFit={Platform.OS !== 'ios'}
        bounces={false}
        scrollEnabled={true}
        nestedScrollEnabled={true}
        overScrollMode="never"
        automaticallyAdjustContentInsets={false}
        automaticallyAdjustsScrollIndicatorInsets={false}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        keyboardDisplayRequiresUserAction={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={true}
        allowsBackForwardNavigationGestures={false}
        startInLoadingState={false}
      />
    </View>
  );

  return (
    <SimpleContainer
      title={"Checkout"}
      navigation={navigation}
      onBackPress={goBack}
      backIcon={true}
      styles={{ backgroundColor: "white" }}
    >
      {loading && <LoadingIndicator />}
      {loadError ? (
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            backgroundColor: "#fff",
          }}
        >
          <Text
            style={{
              fontSize: 18,
              fontWeight: "700",
              color: theme.colors.text,
              marginBottom: 8,
            }}
          >
            Connection lost
          </Text>
          <Text
            style={{
              fontSize: 14,
              color: theme.colors.textMuted,
              textAlign: "center",
              marginBottom: 8,
            }}
          >
            We couldn't load the checkout page. Your cart is safe — check your
            connection and try again.
          </Text>
          <Text
            style={{
              fontSize: 12,
              color: theme.colors.textMuted,
              textAlign: "center",
              marginBottom: 24,
            }}
          >
            If you already completed payment, check Profile → My Orders before
            paying again.
          </Text>
          <TouchableOpacity
            onPress={() => {
              setLoadError(false);
              setLoading(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Retry loading checkout"
            style={{
              backgroundColor: theme.colors.accent,
              borderRadius: 8,
              paddingVertical: 12,
              paddingHorizontal: 32,
            }}
          >
            <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "600" }}>
              Try Again
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel="Back to cart"
            style={{ marginTop: 16, paddingVertical: 8, paddingHorizontal: 16 }}
          >
            <Text style={{ color: theme.colors.textMuted, fontSize: 14 }}>
              Back to Cart
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        loadWebView()
      )}
    </SimpleContainer>
  );
}
