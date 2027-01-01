export const ORDER_STATUSES = Object.freeze(['pending', 'preparing', 'ready', 'delivered', 'cancelled']);

export const ORDER_ITEM_STATUSES = Object.freeze(['pending', 'preparing', 'ready', 'delivered', 'cancelled']);

// The bill's life cycle. It is separate from the kitchen progress above.
export const BILL_STATUSES = Object.freeze(['open', 'closed']);

export const PAYMENT_STATUSES = Object.freeze(['paid', 'unpaid', 'partially_paid']);

export const PAYMENT_METHODS = Object.freeze(['cash', 'bkash', 'nagad', 'card', 'other']);

export const NOTIFICATION_TYPES = Object.freeze(['preparing', 'ready', 'delivered', 'issue', 'custom', 'call_request']);

export const MAX_ITEM_QUANTITY = 99;
