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

  return result;
}

/**
 * Build Wix customer details, including only the fields that have a value.
 */
export function buildContactDetails({ firstName, lastName, phone, email } = {}) {
  const details = {};
  if (firstName) details.firstName = firstName;
  if (lastName) details.lastName = lastName;
  if (phone) details.phone = phone;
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
