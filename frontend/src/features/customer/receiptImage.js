import { downloadBlob } from '../../utils/download';
import { formatMoney, getOrderTableName } from '../../utils/format';

function formatReceiptDate(dateString) {
  if (!dateString) return '';
  return new Date(dateString).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function getStatusStyle(order) {
  if (order.paymentStatus === 'paid') {
    return { label: 'PAID', bg: '#ece3e3', fg: '#621819' };
  }
  if (order.status === 'cancelled') {
    return { label: 'CANCELLED', bg: '#f4efef', fg: '#9b2628' };
  }
  if (order.paymentStatus === 'partially_paid') {
    return { label: 'PARTIALLY PAID', bg: '#ede5e5', fg: '#7e1315' };
  }
  return { label: 'UNPAID', bg: '#ede5e5', fg: '#7e1315' };
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

export async function downloadOrderReceiptPng(order) {
  const width = 440;
  const padX = 28;
  const cardX = 16;
  const cardW = width - cardX * 2;
  const innerX = cardX + padX;
  const innerW = cardW - padX * 2;
  const scale = 2;

  const fontSans = '"Plus Jakarta Sans", Inter, system-ui, -apple-system, "Segoe UI", sans-serif';
  const fontDisplay = '"Fraunces", Georgia, "Times New Roman", serif';

  // Wait briefly for loaded webfonts when available
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts
    }
  }

  // Measure wrapped item rows first so canvas height fits any number of items cleanly
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  mctx.font = `600 14px ${fontSans}`;

  const itemLayouts = (order.items || []).filter((item) => item.status !== 'cancelled').map((item) => {
    const lines = wrapText(mctx, item.name, innerW - 108);
    return { item, lines, rowHeight: Math.max(38, 22 + lines.length * 18) };
  });

  const itemsHeight = itemLayouts.reduce((sum, entry) => sum + entry.rowHeight, 0);
  const hasTable = Boolean(order.tableName || order.tableNumber || order.table?.name);
  const isUnpaid = order.paymentStatus !== 'paid' && order.status !== 'cancelled';
  const hasPaidDate = order.paymentStatus === 'paid' && Boolean(order.paymentTimestamp || order.closedAt || order.updatedAt);

  const cardY = 16;
  const headerBlockH = 162 + (hasTable ? 22 : 0);
  const itemsBlockH = 26 + itemsHeight;
  const totalBlockH = 66 + (isUnpaid ? 24 : 0) + (hasPaidDate ? 22 : 0);
  const footerBlockH = 74;
  const cardH = 6 + headerBlockH + itemsBlockH + totalBlockH + footerBlockH;
  const height = cardY + cardH + 16;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  // Canvas outer cream background
  ctx.fillStyle = '#f6f1f1';
  ctx.fillRect(0, 0, width, height);

  // Receipt card surface
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 20);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#e2d6d6';
  ctx.stroke();
  ctx.clip();

  // Top gradient accent strip
  const accent = ctx.createLinearGradient(cardX, 0, cardX + cardW, 0);
  accent.addColorStop(0, '#3e1516');
  accent.addColorStop(0.6, '#632324');
  accent.addColorStop(1, '#d37b7c');
  ctx.fillStyle = accent;
  ctx.fillRect(cardX, cardY, cardW, 6);

  let y = cardY + 34;

  // Brand title
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3e1516';
  ctx.font = `700 22px ${fontDisplay}`;
  ctx.fillText('Cafe Musafir', width / 2, y);
  y += 18;

  ctx.fillStyle = '#9a4243';
  ctx.font = `700 10px ${fontSans}`;
  ctx.fillText('ORDER RECEIPT', width / 2, y);
  y += 34;

  // Order token ID
  ctx.fillStyle = '#3e1516';
  ctx.font = `700 30px ${fontDisplay}`;
  ctx.fillText(order.tokenNumber || 'ORDER', width / 2, y);
  y += 22;

  // Status pill
  const status = getStatusStyle(order);
  ctx.font = `700 11px ${fontSans}`;
  const pillW = ctx.measureText(status.label).width + 24;
  const pillH = 24;
  drawRoundedRect(ctx, (width - pillW) / 2, y - 6, pillW, pillH, 12);
  ctx.fillStyle = status.bg;
  ctx.fill();
  ctx.fillStyle = status.fg;
  ctx.fillText(status.label, width / 2, y + 10);
  y += 34;

  // Table & Date metadata
  ctx.fillStyle = '#9a4243';
  ctx.font = `600 12.5px ${fontSans}`;
  if (hasTable) {
    ctx.fillText(getOrderTableName(order), width / 2, y);
    y += 20;
  }
  const orderedAt = formatReceiptDate(order.createdAt);
  if (orderedAt) {
    ctx.fillText(`Ordered: ${orderedAt}`, width / 2, y);
  }
  y += 20;

  // Dashed divider helper
  const drawDashedLine = (lineY) => {
    ctx.save();
    ctx.strokeStyle = '#d6bbbb';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(innerX, lineY);
    ctx.lineTo(innerX + innerW, lineY);
    ctx.stroke();
    ctx.restore();
  };

  drawDashedLine(y);
  y += 22;

  // Column headers
  ctx.font = `700 10.5px ${fontSans}`;
  ctx.fillStyle = '#9a4243';
  ctx.textAlign = 'left';
  ctx.fillText('ITEM', innerX, y);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT', innerX + innerW, y);
  y += 14;

  // Item rows
  for (const { item, lines, rowHeight } of itemLayouts) {
    const startY = y + 14;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#2b1313';
    ctx.font = `600 14px ${fontSans}`;
    lines.forEach((line, idx) => {
      ctx.fillText(line, innerX, startY + idx * 18);
    });

    ctx.fillStyle = '#9a4243';
    ctx.font = `500 11.5px ${fontSans}`;
    ctx.fillText(`${item.quantity} × ${formatMoney(item.price)}`, innerX, startY + lines.length * 18 - 1);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#3e1516';
    ctx.font = `700 14px ${fontSans}`;
    ctx.fillText(formatMoney(item.subtotal), innerX + innerW, startY);

    y += rowHeight;
  }

  y += 10;
  drawDashedLine(y);
  y += 28;

  // Total row
  ctx.textAlign = 'left';
  ctx.fillStyle = '#662c2d';
  ctx.font = `700 15px ${fontSans}`;
  ctx.fillText('Total', innerX, y);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#3e1516';
  ctx.font = `800 22px ${fontSans}`;
  ctx.fillText(formatMoney(order.totalAmount), innerX + innerW, y);
  y += 22;

  if (isUnpaid) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7e1315';
    ctx.font = `600 12.5px ${fontSans}`;
    ctx.fillText('Balance due', innerX, y);
    ctx.textAlign = 'right';
    ctx.fillText(formatMoney(order.remainingAmount ?? order.totalAmount), innerX + innerW, y);
    y += 22;
  }

  if (hasPaidDate) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#621819';
    ctx.font = `600 12px ${fontSans}`;
    ctx.fillText(
      `Paid on ${formatReceiptDate(order.paymentTimestamp || order.closedAt || order.updatedAt)}`,
      width / 2,
      y
    );
    y += 22;
  }

  y += 12;

  // Footer note box
  drawRoundedRect(ctx, innerX, y, innerW, 50, 12);
  ctx.fillStyle = '#f6f1f1';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#662c2d';
  ctx.font = `600 11.5px ${fontSans}`;
  ctx.fillText('Show this receipt or Order ID to staff when paying.', width / 2, y + 21);
  ctx.fillStyle = '#9a4243';
  ctx.font = `500 11px ${fontSans}`;
  ctx.fillText('Thank you for visiting Cafe Musafir!', width / 2, y + 38);

  ctx.restore();

  const filename = `${(order.tokenNumber || 'cafe-musafir-receipt').replace(/[^a-zA-Z0-9_-]/g, '-')}-receipt.png`;

  await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Could not generate receipt image'));
        return;
      }
      downloadBlob(blob, filename);
      resolve();
    }, 'image/png');
  });
}
