/**
 * Generate a quote-request invoice PDF for customer download.
 */

import PDFDocument from 'pdfkit';

function formatINR(amount) {
  const n = Number(amount) || 0;
  return `Rs. ${n.toLocaleString('en-IN')}`;
}

/** ASCII minus — Unicode minus (U+2212) renders as garbage in PDF Helvetica. */
function formatDiscountINR(amount) {
  return `- ${formatINR(amount)}`;
}

const TOTALS = { labelX: 330, labelW: 130, amountX: 460, amountW: 85 };

function drawSummaryRow(doc, y, label, amountText, { bold = false } = {}) {
  doc
    .fontSize(bold ? 11 : 10)
    .font(bold ? 'Helvetica-Bold' : 'Helvetica')
    .fillColor(bold ? '#111111' : '#333333');
  doc.text(label, TOTALS.labelX, y, { width: TOTALS.labelW, align: 'right' });
  doc.text(amountText, TOTALS.amountX, y, { width: TOTALS.amountW, align: 'right' });
  return y + (bold ? 20 : 16);
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });
}

function orderRef(order) {
  if (order.uuid) {
    return order.uuid.split('-')[0].toUpperCase();
  }
  return String(order._id || order.id || '').slice(-8).toUpperCase() || '—';
}

function statusLabel(status) {
  const labels = {
    pending: 'Pending',
    contacted: 'Contacted',
    in_progress: 'In progress',
    shipped: 'Shipped',
    closed: 'Closed',
  };
  return labels[status] || status || '—';
}

/**
 * @param {{ order: object, customer?: object }} params
 * @returns {Promise<Buffer>}
 */
export function buildOrderInvoicePdf({ order, customer }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const cust = customer || order.customer || {};
    const items = order.items || [];
    const placedAt = order.placedAt || order.createdAt;
    const ref = orderRef(order);

    // Header
    doc.fontSize(20).font('Helvetica-Bold').text('The Rangoli', { align: 'left' });
    doc.fontSize(10).font('Helvetica').fillColor('#555555')
      .text('Sanitaryware Showroom · Lucknow, Uttar Pradesh');
    doc.moveDown(0.5);
    doc.fontSize(14).font('Helvetica-Bold').fillColor('#111111')
      .text('Quote Request Summary');
    doc.moveDown(1);

    // Meta block
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#111111').text('Reference');
    doc.font('Helvetica').fillColor('#333333').text(ref);
    if (order.uuid) {
      doc.fontSize(8).fillColor('#666666').text(order.uuid);
    }
    doc.moveDown(0.5);

    const metaY = doc.y;
    doc.font('Helvetica-Bold').fillColor('#111111').text('Date', 50, metaY);
    doc.font('Helvetica').fillColor('#333333').text(formatDate(placedAt), 50, metaY + 14);
    doc.font('Helvetica-Bold').fillColor('#111111').text('Status', 280, metaY);
    doc.font('Helvetica').fillColor('#333333').text(statusLabel(order.status), 280, metaY + 14);
    doc.y = metaY + 36;
    doc.moveDown(0.5);

    // Customer
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#111111').text('Customer');
    doc.moveDown(0.3);
    doc.fontSize(10).font('Helvetica').fillColor('#333333');
    doc.text(cust.name || '—');
    if (cust.phone) doc.text(`Phone: ${cust.phone}`);
    if (cust.email) doc.text(`Email: ${cust.email}`);
    if (cust.address) doc.text(`Address: ${cust.address}`);
    doc.moveDown(1);

    // Table header
    const tableTop = doc.y;
    const col = { item: 50, sku: 220, qty: 320, unit: 370, line: 460 };
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#111111');
    doc.text('Product', col.item, tableTop);
    doc.text('SKU', col.sku, tableTop);
    doc.text('Qty', col.qty, tableTop, { width: 40, align: 'right' });
    doc.text('Unit', col.unit, tableTop, { width: 70, align: 'right' });
    doc.text('Amount', col.line, tableTop, { width: 80, align: 'right' });
    doc.moveTo(50, tableTop + 14).lineTo(545, tableTop + 14).strokeColor('#cccccc').stroke();
    doc.y = tableTop + 20;

    // Line items
    doc.font('Helvetica').fontSize(9).fillColor('#333333');
    for (const item of items) {
      const qty = Number(item.qty) || 1;
      const price = Number(item.price) || 0;
      const lineTotal = price * qty;
      const rowY = doc.y;

      if (rowY > 700) {
        doc.addPage();
        doc.y = 50;
      }

      const name = (item.name || 'Product').slice(0, 42);
      doc.text(name, col.item, rowY, { width: 160 });
      doc.text(item.sku || '—', col.sku, rowY, { width: 90 });
      doc.text(String(qty), col.qty, rowY, { width: 40, align: 'right' });
      doc.text(formatINR(price), col.unit, rowY, { width: 70, align: 'right' });
      doc.text(formatINR(lineTotal), col.line, rowY, { width: 80, align: 'right' });
      doc.y = rowY + 16;
    }

    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#111111').lineWidth(1).stroke();

    const subtotal = order.subtotal ?? items.reduce(
      (sum, i) => sum + (Number(i.price) || 0) * (Number(i.qty) || 1),
      0,
    );
    const orderPct = Number(order.adminOrderDiscountPercent) || 0;
    const orderAmt = Number(order.adminOrderDiscountAmount) || 0;
    const total = order.total ?? subtotal;

    let summaryY = doc.y + 10;
    summaryY = drawSummaryRow(doc, summaryY, 'Subtotal', formatINR(subtotal));

    if (orderPct > 0) {
      const discAmt = Math.round(subtotal * orderPct / 100);
      summaryY = drawSummaryRow(
        doc,
        summaryY,
        `Order discount (${orderPct}%)`,
        formatDiscountINR(discAmt),
      );
    }
    if (orderAmt > 0) {
      summaryY = drawSummaryRow(doc, summaryY, 'Order discount', formatDiscountINR(orderAmt));
    }

    summaryY = drawSummaryRow(doc, summaryY, 'Estimated total', formatINR(total), { bold: true });
    doc.y = summaryY + 4;

    if (cust.notes) {
      doc.moveDown(0.8);
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#555555').text('Notes');
      doc.font('Helvetica').fillColor('#666666').text(cust.notes, { width: 495 });
    }

    doc.end();
  });
}

export function invoiceFilename(order) {
  const ref = orderRef(order).toLowerCase();
  return `rangoli-quote-${ref}.pdf`;
}
