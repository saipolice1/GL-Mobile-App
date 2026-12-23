import { wixCient } from '../authentication/wixClient';

const ORDERS_URL = 'https://www.wixapis.com/stores/v2/orders';

async function requestJson(url, options) {
  const res = await wixCient.fetchWithAuth(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  // fetchWithAuth doesn't throw on HTTP errors. These mean Wix has no such order for
  // this customer; anything else (rate limit, expired token, outage) is worth a retry.
  if ([400, 403, 404].includes(res.status)) return null;
  if (!res.ok) throw new Error(`Orders request failed (${res.status})`);
  return res.json();
}

/**
 * Load exactly the order that was asked for, by ID and then by number.
 * Returns null when Wix has no such order for this customer. Never returns a
 * different order. Throws when it couldn't find out (e.g. no connection).
 */
export async function fetchOrder({ orderId, orderNumber }) {
  let failure = null;

  if (orderId) {
    try {
      const data = await requestJson(`${ORDERS_URL}/${encodeURIComponent(orderId)}`, { method: 'GET' });
      if (data?.order) return data.order;
    } catch (error) {
      failure = error;
    }
  }

  if (orderNumber) {
    const data = await requestJson(`${ORDERS_URL}/query`, {
      method: 'POST',
      body: JSON.stringify({
        query: {
          filter: JSON.stringify({ number: { $eq: Number(orderNumber) } }),
          paging: { limit: 50 },
        },
      }),
    });
    const match = data?.orders?.find((order) => String(order.number) === String(orderNumber));
    if (match) return match;
  }

  if (failure) throw failure;
  return null;
}
