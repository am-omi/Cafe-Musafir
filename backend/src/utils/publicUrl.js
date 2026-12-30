import env from '../config/env.js';

/** Builds a link that customers can open, for example from a QR code. */
export const publicUrl = (path) => `${env.publicClientUrl.replace(/\/$/, '')}${path}`;
