import * as Sentry from "@sentry/react-native";
import * as SecureStore from "expo-secure-store";
import { cartV2, currentCartV2 } from "@wix/ecom";
import { wixCient } from "../authentication/wixClient";
import { refreshWixSession } from "../authentication/refreshWixSession";
import { buildCheckoutPrefill } from "../utils/checkoutPrefill";
import { isSessionExpiredError } from "../utils/checkoutErrors";

/**
 * Cart service — the only place that talks to the Wix cart APIs (Cart V2).
 *
 * Cart V1 / Checkout V1 are removed by Wix on 1 Feb 2027. The current cart is
 * the same cart in V1 and V2 (same _id), so existing carts carry over.
 *
 * Every function that returns a cart returns it normalised to the V1 shape the
 * screens read (lineItems[].productName, quantity, price.amount, image,
 * catalogReference, subtotal.formattedAmount, currency, buyerNote, ...), or
 * null when the visitor/member has no current cart.
 */

const THANK_YOU_PAGE_URL = "https://www.graftonliquor.co.nz/store/checkout/thank-you";

// ── Normalising Cart V2 → the V1 shape ──────────────────────────────────────

// Matches V1's formattedAmount for NZD, e.g. "$20.99" / "$1,234.50".
function formatMoney(amount) {
  const value = Number.parseFloat(amount);
  if (!Number.isFinite(value)) return undefined;
  const [whole, cents] = value.toFixed(2).split('.');
  return `$${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${cents}`;
}

function toPrice(money) {
  if (!money) return undefined;
  const amount = money.amount ?? '0';
  const convertedAmount = money.convertedAmount ?? amount;
  return {
    amount,
    convertedAmount,
    formattedAmount: formatMoney(amount),
    formattedConvertedAmount: formatMoney(convertedAmount),
  };
}

const AVAILABILITY_STATUS = {
  IN_STOCK: 'AVAILABLE',
  PARTIALLY_IN_STOCK: 'PARTIALLY_AVAILABLE',
  OUT_OF_STOCK: 'NOT_AVAILABLE',
  REMOVED_FROM_CATALOG: 'NOT_FOUND',
};

function normaliseLineItem(item) {
  const { quantityInfo = {}, pricing = {}, source = {}, attributes = {} } = item;
  return {
    _id: item._id,
    quantity: quantityInfo.requestedQuantity ?? quantityInfo.confirmedQuantity ?? 0,
    catalogReference: source.catalogReference,
    rootCatalogItemId: source.rootCatalogItemId,
    productName: item.name,
    url: attributes.url,
    image: attributes.image,
    descriptionLines: attributes.descriptionLines ?? [],
    physicalProperties: attributes.physicalProperties,
    itemType: attributes.itemType,
    // V1 price = after automatic discounts, fullPrice = catalog price,
    // priceBeforeDiscounts = catalog sale price, lineItemPrice = price × quantity.
    price: toPrice(pricing.unitPrice),
    fullPrice: toPrice(pricing.breakdown?.fullPrice),
    priceBeforeDiscounts: toPrice(pricing.breakdown?.salePrice),
    lineItemPrice: toPrice(pricing.totalPrice),
    availability: {
      status: AVAILABILITY_STATUS[item.status] ?? item.status,
      quantityAvailable: quantityInfo.availableQuantity ?? undefined,
    },
  };
}

function normaliseCart(cart) {
  if (!cart?._id) return null;
  const currency = cart.businessInfo?.currencyCode ?? cart.customerInfo?.currencyCode;
  const { visitorId, memberId, contactId, email } = cart.customerInfo ?? {};
  return {
    _id: cart._id,
    revision: cart.revision,
    lineItems: (cart.lineItems ?? []).map(normaliseLineItem),
    currency,
    conversionCurrency: cart.customerInfo?.currencyCode ?? currency,
    buyerNote: cart.note ?? undefined,
    buyerInfo: { visitorId, memberId, contactId, email },
    subtotal: toPrice(cart.subtotal),
    subtotalAfterDiscounts: toPrice(cart.legacyFields?.subtotalAfterCouponDiscount ?? cart.subtotal),
    discount: toPrice(cart.legacyFields?.couponDiscount),
    taxIncludedInPrices: cart.taxInfo?.pricesIncludeTax,
    weightUnit: cart.deliveryInfo?.weightUnit,
    purchaseFlowId: cart.purchaseFlowId,
    _createdDate: cart._createdDate,
    _updatedDate: cart._updatedDate,
  };
}

// The Wix SDK rewrites request objects in place (e.g. addressLine1 → addressLine),
// so every request — including retries — must be built from fresh objects.
function copy(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

// App line items ({ quantity, catalogReference }) → Cart V2 catalog items.
function toCatalogItems(lineItems) {
  return lineItems.map(({ catalogReference, quantity }) => ({
    catalogReference: copy(catalogReference),
    quantity,
  }));
}

// ── Stock limits ────────────────────────────────────────────────────────────
// Cart V1 silently capped quantities at the available stock; Cart V2 rejects
// the request with INSUFFICIENT_INVENTORY. These helpers retry with the capped
// quantities so adding/updating behaves as before.

function insufficientInventoryItems(err) {
  const appError = err?.details?.applicationError;
  if (appError?.code !== 'INSUFFICIENT_INVENTORY') return null;
  return appError.data?.invalidItems ?? null;
}

function optionsKey(options) {
  const opts = options?.options && Object.keys(options.options).length === 0
    ? { ...options, options: undefined }
    : options;
  const entries = Object.entries(opts ?? {}).filter(([, value]) => value !== undefined);
  return JSON.stringify(entries.sort(([a], [b]) => a.localeCompare(b)));
}

function sameCatalogItem(a, b) {
  return a?.catalogItemId === b?.catalogItemId && a?.appId === b?.appId;
}

// Returns the line items capped to the available stock, or null if the error
// can't be matched to the request.
function capLineItems(lineItems, invalidItems) {
  const capped = lineItems.map((item) => ({ ...item }));
  for (const invalid of invalidItems) {
    const ref = invalid.id?.catalogReference;
    let matches = capped.filter((item) => sameCatalogItem(item.catalogReference, ref));
    if (matches.length > 1) {
      matches = matches.filter((item) => optionsKey(item.catalogReference.options) === optionsKey(ref?.options));
    }
    if (matches.length === 0) return null;

    // requestedQuantity = quantity already in the cart + quantity being added.
    const adding = matches.reduce((sum, item) => sum + item.quantity, 0);
    let room = Math.max(0, invalid.availableQuantity - (invalid.requestedQuantity - adding));
    for (const item of matches) {
      item.quantity = Math.min(item.quantity, room);
      room -= item.quantity;
    }
  }
  return capped.filter((item) => item.quantity > 0);
}

// ── Current cart ────────────────────────────────────────────────────────────

export async function getCart() {
  const { cart } = await wixCient.currentCartV2.getCurrentCart();
  return normaliseCart(cart);
}

export async function addToCart(lineItems) {
  const add = async (items) => {
    const { cart } = await wixCient.currentCartV2.addLineItemsToCurrentCart({
      catalogItems: toCatalogItems(items),
    });
    return normaliseCart(cart);
  };
  try {
    return await add(lineItems);
  } catch (err) {
    const invalidItems = insufficientInventoryItems(err);
    const capped = invalidItems && capLineItems(lineItems, invalidItems);
    if (!capped) throw err;
    return capped.length > 0 ? add(capped) : getCart();
  }
}

export async function updateQuantity(lineItemId, quantity) {
  if (quantity <= 0) {
    return removeLineItems([lineItemId]);
  }
  const update = async (newQuantity) => {
    const { cart } = await wixCient.currentCartV2.updateLineItemsInCurrentCart({
      lineItems: [{ lineItemId, quantity: { newQuantity } }],
    });
    return normaliseCart(cart);
  };
  try {
    return await update(Math.round(quantity));
  } catch (err) {
    const available = insufficientInventoryItems(err)
      ?.find((item) => item.id?.lineItemId === lineItemId)?.availableQuantity;
    if (!(available >= 1)) throw err;
    return update(available);
  }
}

export async function removeLineItems(lineItemIds) {
  const { cart } = await wixCient.currentCartV2.removeLineItemsFromCurrentCart(lineItemIds);
  return normaliseCart(cart);
}

export async function setBuyerNote(note) {
  const { cart } = await wixCient.currentCartV2.updateCurrentCart({ note });
  return normaliseCart(cart);
}

// ── Stock check ─────────────────────────────────────────────────────────────

// Lines that can't be checked out as they are: sold out / removed (available 0)
// or more requested than is left. Works on a normalised cart.
export function getStockProblems(cart) {
  return (cart?.lineItems ?? []).flatMap((item) => {
    const { status, quantityAvailable } = item.availability ?? {};
    const name = item.productName?.translated || item.productName?.original || 'An item';
    if (status === 'NOT_AVAILABLE' || status === 'NOT_FOUND' || quantityAvailable === 0) {
      return [{ lineItemId: item._id, name, available: 0 }];
    }
    if (quantityAvailable != null && item.quantity > quantityAvailable) {
      return [{ lineItemId: item._id, name, available: quantityAvailable }];
    }
    return [];
  });
}

// Thrown by prepareCheckoutAndGetRedirect when the cart has stock problems.
export const STOCK_PROBLEMS = '__STOCK_PROBLEMS__';

function stockError(problems) {
  const err = new Error(STOCK_PROBLEMS);
  err.problems = problems;
  return err;
}

// Removes sold-out lines and lowers quantities to what's left. Returns the cart.
export async function fixStockProblems(problems) {
  const soldOut = problems.filter((p) => p.available === 0).map((p) => p.lineItemId);
  for (const p of problems.filter((p) => p.available > 0)) {
    await updateQuantity(p.lineItemId, p.available);
  }
  if (soldOut.length > 0) {
    await removeLineItems(soldOut);
  }
  return getCart();
}

// ── Checkout ────────────────────────────────────────────────────────────────

// Runs a checkout step; if the Wix session expired or is no longer active,
// refreshes it and retries once. Errors are reported to Sentry tagged by step.
async function withSessionRetry(step, fn, tags = {}) {
  try {
    return await fn();
  } catch (err) {
    if (!isSessionExpiredError(err)) {
      console.error(`[Checkout] ${step} failed:`, err?.message, err?.response?.data ?? err);
      Sentry.captureException(err, { tags: { step, ...tags } });
      throw err;
    }
    // Session expired or revoked — refresh silently and retry once
    console.log(`[Checkout] Session inactive at ${step}, refreshing tokens...`);
    try {
      await refreshWixSession();
      return await fn();
    } catch (retryErr) {
      // Still "not active" after a successful token refresh: the Wix session behind the
      // login is gone (e.g. ended on the website). Clear it so the member logs in again.
      if (isSessionExpiredError(retryErr)) {
        console.log(`[Checkout] Session still inactive at ${step} after refresh — login required`);
        try { await SecureStore.deleteItemAsync('wixSession'); } catch (_) {}
        throw new Error('__SESSION_EXPIRED__');
      }
      console.error(`[Checkout] ${step} retry after session refresh failed:`, retryErr?.message);
      if (retryErr?.message !== '__SESSION_EXPIRED__') {
        Sentry.captureException(retryErr, { tags: { step: `${step}_retry`, ...tags } });
      }
      throw retryErr;
    }
  }
}

async function createRedirect(cartId, callbacks) {
  const { redirectSession } = await wixCient.redirects.createRedirectSession({
    ecomCheckout: { checkoutId: cartId },
    callbacks,
  });
  return redirectSession;
}

// Pre-fill the member's contact details and saved address (always NZ) so the
// hosted checkout doesn't default to another country, and mark the order as a
// web order. Never blocks checkout: falls back to just the address, then gives up.
async function prefillCart(cart, { contact, savedAddress }) {
  const prefill = () => ({
    ...buildCheckoutPrefill({ contact, savedAddress, currentAddress: cart.deliveryInfo?.address }),
    source: { channelType: currentCartV2.ChannelType.WEB },
  });
  try {
    await wixCient.currentCartV2.updateCurrentCart(prefill());
    return;
  } catch (err) {
    console.log('[Checkout] Cart prefill failed, retrying with the address only:', err?.message);
  }
  try {
    const { deliveryInfo, source } = prefill();
    await wixCient.currentCartV2.updateCurrentCart({ deliveryInfo, source });
  } catch (_) {}
}

/**
 * Prepare the current cart for checkout and return the Wix redirect session
 * for the hosted checkout page.
 */
export async function prepareCheckoutAndGetRedirect({ contact, savedAddress } = {}) {
  const cart = await withSessionRetry('loadCart', async () => {
    const { cart } = await wixCient.currentCartV2.getCurrentCart();
    return cart;
  });
  if (!cart?.lineItems?.length) {
    throw new Error('Your cart is empty.');
  }

  // Don't send sold-out or over-stock items to the hosted checkout — it would
  // just block the order ("One or more of your items are sold out").
  const problems = getStockProblems(normaliseCart(cart));
  if (problems.length > 0) {
    throw stockError(problems);
  }

  await prefillCart(cart, { contact, savedAddress });

  return withSessionRetry(
    'createRedirectSession',
    () => createRedirect(cart._id, { thankYouPageUrl: THANK_YOU_PAGE_URL }),
    { cartId: cart._id },
  );
}

/**
 * "Buy now": check out the given items in a separate cart, leaving the
 * current cart untouched. Returns the Wix redirect session.
 */
export async function buyNowRedirect(lineItems, callbacks = { thankYouPageUrl: THANK_YOU_PAGE_URL }) {
  const cart = await withSessionRetry('buyNowCreateCart', () =>
    wixCient.cartV2.createCart({
      cart: { source: { channelType: cartV2.ChannelType.OTHER_PLATFORM } },
      catalogItems: toCatalogItems(lineItems),
    })
  );

  return withSessionRetry(
    'buyNowRedirectSession',
    () => createRedirect(cart._id, callbacks),
    { cartId: cart._id },
  );
}
