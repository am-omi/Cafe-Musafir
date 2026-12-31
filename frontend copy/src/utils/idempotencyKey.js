const toHex = (byte) => byte.toString(16).padStart(2, '0');

export function createIdempotencyKey() {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(12));
  return `cm-${Array.from(bytes, toHex).join('')}`;
}
