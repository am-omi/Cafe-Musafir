import { Server } from 'socket.io';
import env from '../config/env.js';
import { ROLES } from '../constants/roles.js';
import { verifyToken } from '../services/tokenService.js';

const ADMIN_ROOM = 'admins';
const CUSTOMER_REFERENCE_PATTERN = /^[a-zA-Z0-9_-]{16,64}$/;

let io;

// Customers connect without a token, but a token that is sent must be valid.
function authenticateSocket(socket, next) {
  const token = socket.handshake.auth?.token;
  if (!token) return next();
  try {
    socket.data.identity = verifyToken(token);
    next();
  } catch {
    next(new Error('Invalid or expired session'));
  }
}

function handleConnection(socket) {
  if (socket.data.identity?.role === ROLES.SUPER_ADMIN) socket.join(ADMIN_ROOM);
  if (socket.data.identity?.role === ROLES.OWNER && socket.data.identity.ownerId) {
    socket.join(`owner:${socket.data.identity.ownerId}`);
  }
  socket.on('customer:join', (reference) => {
    if (typeof reference === 'string' && CUSTOMER_REFERENCE_PATTERN.test(reference)) socket.join(reference);
  });
}

export function createSocketServer(httpServer) {
  io = new Server(httpServer, { cors: { origin: env.clientUrl, credentials: true } });
  io.use(authenticateSocket);
  io.on('connection', handleConnection);
}

export const emitToAdmins = (event, payload) => io?.to(ADMIN_ROOM).emit(event, payload);

export const emitToOwner = (ownerId, event, payload) => io?.to(`owner:${ownerId}`).emit(event, payload);

export const emitToCustomer = (customerReference, event, payload) => io?.to(customerReference).emit(event, payload);
