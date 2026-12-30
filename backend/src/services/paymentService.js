import { Payment } from '../models/index.js';
import { emitToAdmins } from '../sockets/index.js';
import { HttpError } from '../utils/HttpError.js';
import { roundMoney } from '../utils/money.js';
import { updateOrder } from './orderService.js';

function getPaymentStatus(paidAmount, remainingAmount) {
  if (remainingAmount === 0) return 'paid';
  return paidAmount > 0 ? 'partially_paid' : 'unpaid';
}

/** Shares a payment between owners in proportion to their sales. */
function allocateToOwners(order, paidAmount) {
  return order.ownerBreakdown.map((row) => {
    const ownerPaid = paidAmount === order.totalAmount
      ? row.sales
      : roundMoney(row.sales * (paidAmount / order.totalAmount));
    return { ...row.toObject(), paidAmount: ownerPaid, unpaidAmount: Math.max(0, row.sales - ownerPaid) };
  });
}

export async function recordPayment(orderId, input) {
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new HttpError(400, 'Valid payment amount is required');

  let recordedAmount = 0;
  const order = await updateOrder(orderId, (current) => {
    const balance = Math.max(0, current.totalAmount - current.paidAmount);
    if (balance === 0) throw new HttpError(409, 'This order is already fully paid.');

    recordedAmount = Math.min(amount, balance);
    const paidAmount = current.paidAmount + recordedAmount;
    const remainingAmount = Math.max(0, current.totalAmount - paidAmount);
    current.set({
      paidAmount,
      remainingAmount,
      paymentStatus: getPaymentStatus(paidAmount, remainingAmount),
      paymentMethod: input.method || 'cash',
      paymentTimestamp: new Date(),
      ownerBreakdown: allocateToOwners(current, paidAmount)
    });
  });

  await Payment.create({ order: order._id, amount: recordedAmount, method: order.paymentMethod });
  emitToAdmins('orders:update', order);
  return order;
}
