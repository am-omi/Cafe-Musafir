import QRCode from 'qrcode';
import sharp from 'sharp';

const TOKEN_WIDTH = 720;
const TOKEN_HEIGHT = 940;

const svgToPng = (svg) => sharp(Buffer.from(svg)).png().toBuffer();

const escapeXml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

export async function createQrPng(text) {
  const svg = await QRCode.toString(text, { type: 'svg', width: 600, margin: 2, errorCorrectionLevel: 'M' });
  return svgToPng(svg);
}

export function createOrderTokenPng(order) {
  const rows = order.items.map((item, index) =>
    `<text x="70" y="${390 + index * 48}" fill="#3b2a20" font-size="24" font-family="Arial">${escapeXml(item.name)} — Qty ${item.quantity} — ৳${item.subtotal}</text>`
  ).join('');

  return svgToPng(`<svg xmlns="http://www.w3.org/2000/svg" width="${TOKEN_WIDTH}" height="${TOKEN_HEIGHT}" viewBox="0 0 ${TOKEN_WIDTH} ${TOKEN_HEIGHT}">
    <rect width="100%" height="100%" rx="28" fill="#fffaf3"/>
    <rect x="30" y="30" width="660" height="880" rx="20" fill="#fff" stroke="#d8b98b" stroke-width="3"/>
    <text x="360" y="105" text-anchor="middle" fill="#173f35" font-size="42" font-weight="700" font-family="Georgia">CAFE MUSAFIR</text>
    <text x="360" y="155" text-anchor="middle" fill="#9a7042" font-size="24" font-family="Arial">ORDER TOKEN</text>
    <line x1="70" y1="190" x2="650" y2="190" stroke="#e6d5bc" stroke-width="2"/>
    <text x="70" y="238" fill="#3b2a20" font-size="26" font-weight="700" font-family="Arial">TOKEN NO: ${escapeXml(order.tokenNumber)}</text>
    <text x="70" y="286" fill="#3b2a20" font-size="26" font-family="Arial">TABLE: ${escapeXml(order.tableName || (order.tableNumber ? 'Table' : 'Walk-in'))}</text>
    <text x="70" y="350" fill="#173f35" font-size="24" font-weight="700" font-family="Arial">PRODUCTS:</text>
    ${rows}
    <line x1="70" y1="790" x2="650" y2="790" stroke="#e6d5bc" stroke-width="2"/>
    <text x="70" y="842" fill="#173f35" font-size="30" font-weight="700" font-family="Arial">TOTAL: ৳${order.totalAmount}</text>
    <text x="650" y="842" text-anchor="end" fill="#7a4d24" font-size="22" font-family="Arial">PAYMENT: ${order.paymentStatus.replace('_', ' ').toUpperCase()}</text>
    <text x="360" y="890" text-anchor="middle" fill="#9a7042" font-size="20" font-family="Arial">Thank You for Visiting Cafe Musafir.</text>
  </svg>`);
}
