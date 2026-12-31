import { io } from 'socket.io-client';

let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io({ transports: ['websocket', 'polling'] });
  }
  return socket;
}

/** Creates a new socket with custom options (for admin auth). */
export function createSocket(options = {}) {
  return io({ transports: ['websocket', 'polling'], ...options });
}

export function joinAdminRoom() {
  getSocket().emit('admin:join');
}

export function joinCustomerRoom(customerReference) {
  getSocket().emit('customer:join', customerReference);
}

export function onOrderUpdate(callback) {
  getSocket().on('order:update', callback);
  return () => getSocket().off('order:update', callback);
}

export function onOrdersNew(callback) {
  getSocket().on('orders:new', callback);
  return () => getSocket().off('orders:new', callback);
}

export function onOrdersUpdate(callback) {
  getSocket().on('orders:update', callback);
  return () => getSocket().off('orders:update', callback);
}

export function onCustomerNotification(callback) {
  getSocket().on('customer:notification', callback);
  return () => getSocket().off('customer:notification', callback);
}
