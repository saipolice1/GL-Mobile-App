import { wixCient } from '../authentication/wixClient';
import { cacheProducts, getCachedProducts } from './productCache';

const PAGE_SIZE = 100; // Wix max per request
const MAX_PRODUCTS = 1000;

// Shared by startup prefetch and Search (react-query key ['all-products'])
export const ALL_PRODUCTS_KEY = ['all-products'];
export const ALL_PRODUCTS_STALE_MS = 5 * 60 * 1000;

// The full-catalogue download in progress, if any. Startup, Home and Search all
// join it instead of each paging through the whole catalogue.
let inFlight = null;

async function downloadCatalogue() {
  let all = [];
  let offset = 0;
  while (all.length < MAX_PRODUCTS) {
    const response = await wixCient.products
      .queryProducts()
      .skip(offset)
      .limit(PAGE_SIZE)
      .find();
    const items = response?.items || [];
    // rawLength = unfiltered page size (tobacco filter), so paging doesn't stop early
    const pageCount = response?.rawLength ?? items.length;
    all = [...all, ...items];
    offset += PAGE_SIZE;
    if (pageCount < PAGE_SIZE) break;
  }
  // Never store an empty catalogue as if it were a good result
  if (all.length === 0) throw new Error('Catalogue returned no products');
  await cacheProducts(all);
  return all;
}

/** Download the full catalogue and save it to the device cache. */
export function fetchCatalogue() {
  if (!inFlight) {
    inFlight = downloadCatalogue().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

/**
 * Full catalogue: device cache when fresh, otherwise downloaded.
 * With refreshInBackground, a cached result also updates the cache for next time.
 */
export async function loadCatalogue({ refreshInBackground = false } = {}) {
  const cached = await getCachedProducts();
  if (cached?.length > 0) {
    if (refreshInBackground) fetchCatalogue().catch(() => {});
    return cached;
  }
  return fetchCatalogue();
}
