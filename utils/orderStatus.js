// What Wix tells us about an order: whether staff have marked it fulfilled. It does
// not tell us when a delivery arrives, so the app must never say "Delivered".
const PLACED = { label: 'Order Placed', color: '#F59E0B', bg: '#FEF3C7', icon: 'time-outline' };
const PARTIAL = { label: 'Partially Shipped', color: '#3B82F6', bg: '#EFF6FF', icon: 'cube-outline' };
const SHIPPED = { label: 'Shipped', color: '#10B981', bg: '#ECFDF5', icon: 'cube-outline' };
const PICKUP_PARTIAL = { ...PARTIAL, label: 'Partially Fulfilled', icon: 'bag-handle-outline' };
const PICKUP_FULFILLED = { ...SHIPPED, label: 'Fulfilled', icon: 'bag-handle-outline' };
const CANCELLED = { label: 'Cancelled', color: '#EF4444', bg: '#FEF2F2', icon: 'close-circle-outline' };

export function isPickupOrder(order) {
  return !!(order?.shippingInfo?.pickupDetails || order?.shippingInfo?.logistics?.pickupDetails);
}

/** Label, colours and icon for an order's current status. */
export function getOrderStatus(order) {
  const pickup = isPickupOrder(order);
  switch (order?.fulfillmentStatus) {
    case 'FULFILLED': return pickup ? PICKUP_FULFILLED : SHIPPED;
    case 'PARTIALLY_FULFILLED': return pickup ? PICKUP_PARTIAL : PARTIAL;
    case 'CANCELLED': return CANCELLED;
    default: return PLACED;
  }
}

/** Timeline steps, with `done` for the ones that have happened. */
export function getOrderTimeline(order) {
  const status = getOrderStatus(order);
  const started = status !== PLACED;
  const next = isPickupOrder(order) ? PICKUP_FULFILLED : SHIPPED;
  return [
    { key: 'placed', label: PLACED.label, icon: 'receipt-outline', done: true },
    { key: 'fulfilled', label: started ? status.label : next.label, icon: next.icon, done: started },
  ];
}
