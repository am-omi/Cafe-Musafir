import { Admin, Payment } from '../models/index.js';
import { emitToAdmins } from '../sockets/index.js';
import { HttpError } from '../utils/HttpError.js';
import { roundMoney } from '../utils/money.js';
import { calculateBill, closeOrder } from './orderBilling.js';
import { emitOrderToCustomer, updateOrder } from './orderService.js';

async function findConfirmingAdmin(adminId) {
  const admin = await Admin.findById(adminId).select('name');
  if (!admin) throw new HttpError(401, 'Administrator account no longer exists.');
  return admin;
}

function assertPayable(order) {
  if (order.paymentStatus === 'paid' || order.orderStatus === 'closed') {
    throw new HttpError(409, order.status === 'cancelled'
      ? 'This order was cancelled.'
      : 'This order is already fully paid.');
  }
}

/** Saves a payment. `getAmount` sees the latest order, so concurrent changes are never missed. */
async function savePayment(orderId, { getAmount, method, adminId }) {
  const admin = await findConfirmingAdmin(adminId);
  let amount = 0;
  const order = await updateOrder(orderId, (current) => {
    assertPayable(current);
    amount = getAmount(current);
    current.set({
      ...calculateBill(current.items, roundMoney(current.paidAmount + amount)),
      paymentMethod: method,
      paymentTimestamp: new Date(),
      paymentConfirmedBy: admin._id
    });
    if (current.remainingAmount === 0) {
      current.paymentStatus = 'paid';
      closeOrder(current);
    }
  });

  if (amount > 0) {
    await Payment.create({ order: order._id, amount, method: order.paymentMethod, recordedBy: admin.name });
  }
  await order.populate('paymentConfirmedBy', 'name');
  emitToAdmins('orders:update', order);
  emitOrderToCustomer(order);
  return order;
}

export function recordPayment(orderId, input, adminId) {
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new HttpError(400, 'Valid payment amount is required');
  return savePayment(orderId, {
    adminId,
    method: input.method || 'cash',
    getAmount: (order) => Math.min(amount, order.remainingAmount)
  });
}

/** Confirms cash for the whole balance and closes the order. */
export function markOrderPaid(orderId, { expectedAmount }, adminId) {
  if (typeof expectedAmount !== 'number' || !Number.isFinite(expectedAmount)) {
    throw new HttpError(400, 'The amount shown on the bill is required.');
  }
  return savePayment(orderId, {
    adminId,
    method: 'cash',
    getAmount: (order) => {
      // The customer may have added items after the admin read out the total.
      if (order.remainingAmount !== expectedAmount) {
        throw new HttpError(409, `The bill has changed. The amount to collect is now ৳${order.remainingAmount}.`);
      }
      return order.remainingAmount;
    }
  });
}
