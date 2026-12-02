/**
 * Helpers for prefilling the Wix checkout (via the Cart V2 current cart) with
 * the member's saved details.
 */

/**
 * Parse a free-form NZ address string (e.g. "12, Queen Street, Auckland, 1010")
 * into Wix address fields.
 */
export function parseNzAddress(address) {
  if (!address || typeof address !== 'string') return {};

  const parts = address
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) return {};

  const first = parts[0];
  let addressLine1 = first;
  let usedParts = 1;

  // A leading bare street number ("12" or "12A") belongs with the street name.
  if (/^\d+[a-zA-Z]?$/.test(first) && parts.length > 1) {
    addressLine1 = `${first} ${parts[1]}`;
    usedParts = 2;
  }

  const result = { addressLine1 };

  const postalCode = parts.find((part) => /^\d{4}$/.test(part));
  if (postalCode) {
    result.postalCode = postalCode;
    const cityIndex = parts.indexOf(postalCode) - 1;
    if (cityIndex >= usedParts) {
      result.city = parts[cityIndex];
    }
  }

  // Wix requires a region for NZ addresses (the hosted checkout shows
  // "Region * — Choose an option" otherwise).
  const subdivision = nzRegion(parts.slice(usedParts), postalCode);
  if (subdivision) result.subdivision = subdivision;

  return result;
}

// NZ regions as ISO 3166-2 codes (the format Wix uses for subdivisions).
const NZ_REGIONS = {
  'northland': 'NZ-NTL',
  'auckland': 'NZ-AUK',
  'waikato': 'NZ-WKO',
  'bay of plenty': 'NZ-BOP',
  'gisborne': 'NZ-GIS',
  "hawke's bay": 'NZ-HKB',
  'hawkes bay': 'NZ-HKB',
  'taranaki': 'NZ-TKI',
  'manawatu-whanganui': 'NZ-MWT',
  'manawatu-wanganui': 'NZ-MWT',
  'wellington': 'NZ-WGN',
  'tasman': 'NZ-TAS',
  'nelson': 'NZ-NSN',
  'marlborough': 'NZ-MBH',
  'west coast': 'NZ-WTC',
  'canterbury': 'NZ-CAN',
  'otago': 'NZ-OTA',
  'southland': 'NZ-STL',
  'chatham islands': 'NZ-CIT',
};

// Cities whose name isn't their region's name.
const NZ_CITY_REGIONS = {
  'whangarei': 'NZ-NTL',
  'hamilton': 'NZ-WKO',
  'tauranga': 'NZ-BOP',
  'rotorua': 'NZ-BOP',
  'napier': 'NZ-HKB',
  'hastings': 'NZ-HKB',
  'new plymouth': 'NZ-TKI',
  'palmerston north': 'NZ-MWT',
  'whanganui': 'NZ-MWT',
  'lower hutt': 'NZ-WGN',
  'upper hutt': 'NZ-WGN',
  'porirua': 'NZ-WGN',
  'blenheim': 'NZ-MBH',
  'christchurch': 'NZ-CAN',
  'dunedin': 'NZ-OTA',
  'queenstown': 'NZ-OTA',
  'invercargill': 'NZ-STL',
};

// "Māngere-Ōtāhuhu" → "mangere-otahuhu"
function plain(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/**
 * Work out the NZ region (ISO 3166-2, e.g. "NZ-AUK") from address parts:
 * a region name, then a known city, then Auckland postcodes (0600–2699).
 */
export function nzRegion(parts = [], postalCode) {
  const names = parts.map(plain);
  for (const name of [...names].reverse()) {
    if (NZ_REGIONS[name]) return NZ_REGIONS[name];
  }
  for (const name of names) {
    if (NZ_CITY_REGIONS[name]) return NZ_CITY_REGIONS[name];
  }
  const code = Number(postalCode);
  if (code >= 600 && code <= 2699) return 'NZ-AUK';
  return undefined;
}

/**
 * Wix's checkout phone field needs international format: "022 303 9580" or
 * "+64 22 303 9580" → "+64223039580". Anything else is returned unchanged.
 */
export function toNzE164(phone) {
  if (!phone) return phone;
  const digits = String(phone).replace(/[^\d+]/g, '');
  if (/^\+64\d{7,10}$/.test(digits)) return digits;
  if (/^64\d{7,10}$/.test(digits)) return `+${digits}`;
  if (/^0\d{7,10}$/.test(digits)) return `+64${digits.slice(1)}`;
  return phone;
}

/**
 * Build Wix customer details, including only the fields that have a value.
 */
export function buildContactDetails({ firstName, lastName, phone, email } = {}) {
  const details = {};
  if (firstName) details.firstName = firstName;
  if (lastName) details.lastName = lastName;
  if (phone) details.phone = toNzE164(phone);
  if (email) details.email = email;
  return details;
}

// Cart V2 merges address fields on update, so every field we don't set is
// cleared explicitly (null) — otherwise a geo-detected address (e.g. an
// Australian state/postcode) would survive next to the NZ details.
const EMPTY_ADDRESS = {
  subdivision: null,
  city: null,
  postalCode: null,
  streetAddress: null,
  addressLine1: null,
  addressLine2: null,
  location: null,
};

/**
 * Build the delivery address for the cart, or undefined to leave it as is.
 * The country is always NZ: a saved address replaces the cart's address, and
 * without one a non-NZ (geo-detected) address is reset to just the country.
 */
export function buildDeliveryAddress({ savedAddress, currentAddress } = {}) {
  const parsed = parseNzAddress(savedAddress);
  if (parsed.addressLine1) {
    return { ...EMPTY_ADDRESS, country: 'NZ', ...parsed };
  }
  if (currentAddress?.country !== 'NZ') {
    return { ...EMPTY_ADDRESS, country: 'NZ' };
  }
  return undefined;
}

/**
 * Build the Cart V2 prefill (customer details + delivery address) used by the
 * hosted Wix checkout. `currentAddress` is the cart's existing delivery address.
 */
export function buildCheckoutPrefill({ savedAddress, contact, currentAddress } = {}) {
  const prefill = {};

  const customerInfo = buildContactDetails(contact);
  if (Object.keys(customerInfo).length > 0) {
    prefill.customerInfo = customerInfo;
  }

  const address = buildDeliveryAddress({ savedAddress, currentAddress });
  if (address) {
    prefill.deliveryInfo = { address };
  }

  return prefill;
}
