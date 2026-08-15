/**
 * src/util/mail.util.js
 *
 * Nodemailer setup + vendor email template.
 *
 * Required .env variables:
 *   SMTP_USER      — Gmail address used to send  (e.g. noreply@therangoli.com)
 *   SMTP_PASS      — Gmail App Password (16-char, NOT your normal password)
 *                    Settings → Security → 2-Step Verification → App Passwords
 *   VENDOR_EMAIL   — Where the quote request lands (e.g. sales@therangoli.com)
 *
 * Optional:
 *   SMTP_HOST      — defaults to smtp.gmail.com
 *   SMTP_PORT      — defaults to 465
 */

import nodemailer from 'nodemailer';

let transporter = null;

function smtpAuth() {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s/g, '') || '';
  if (!user || !pass) {
    throw new Error(
      'SMTP credentials missing. Set SMTP_USER and SMTP_PASS in Backend_RAG/.env (Gmail App Password, no spaces).',
    );
  }
  return { user, pass };
}

function getTransporter() {
  if (!transporter) {
    const auth = smtpAuth();
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT || 465),
      secure: true,
      auth,
    });
  }
  return transporter;
}

/** Pre-create SMTP client at startup so background sends don't pay first-connection cost. */
export function warmUpMailTransport() {
  try {
    getTransporter();
    console.log('[mail] SMTP transport ready');
  } catch (err) {
    console.warn('[mail] SMTP not configured:', err.message);
  }
}


function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

function itemRows(items) {
  return items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #f0f0f0;font-size:14px;color:#111">
          ${item.name || '—'}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #f0f0f0;font-size:13px;color:#555;white-space:nowrap">
          ${item.sku || '—'}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #f0f0f0;font-size:13px;color:#555;text-align:center">
          ${item.qty}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #f0f0f0;font-size:13px;color:#111;text-align:right;white-space:nowrap">
          ${formatINR(item.price)}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #f0f0f0;font-size:13px;font-weight:600;color:#111;text-align:right;white-space:nowrap">
          ${formatINR((item.price || 0) * (item.qty || 1))}
        </td>
      </tr>`,
    )
    .join('');
}

function buildEmailHtml({ customer, items, total, submittedAt, orderUuid }) {
  const dateStr = new Date(submittedAt || Date.now()).toLocaleString('en-IN', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });
  const refLine = orderUuid
    ? `<p style="margin:0 0 4px;font-size:12px;color:#999;text-transform:uppercase;letter-spacing:.8px">Order reference</p>
          <p style="margin:0 0 28px;font-size:14px;color:#111;font-family:monospace">${orderUuid}</p>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'Helvetica Neue',Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 0">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.08)">

        <!-- Header -->
        <tr>
          <td style="background:#111;padding:24px 32px">
            <p style="margin:0;font-size:22px;font-weight:700;color:#fff;letter-spacing:.5px">The Rangoli</p>
            <p style="margin:4px 0 0;font-size:12px;color:#999;text-transform:uppercase;letter-spacing:1px">Sanitaryware Showroom — Quote Request</p>
          </td>
        </tr>

        <!-- Body -->
        <tr><td style="padding:32px">

          <p style="margin:0 0 4px;font-size:12px;color:#999;text-transform:uppercase;letter-spacing:.8px">Received</p>
          <p style="margin:0 0 28px;font-size:14px;color:#555">${dateStr}</p>
          ${refLine}

          <!-- Customer details -->
          <p style="margin:0 0 12px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;color:#111;border-bottom:2px solid #f0f0f0;padding-bottom:8px">Customer Details</p>
          <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px">
            <tr>
              <td style="font-size:13px;color:#555;padding:5px 0;width:110px">Name</td>
              <td style="font-size:14px;color:#111;font-weight:500;padding:5px 0">${customer.name}</td>
            </tr>
            <tr>
              <td style="font-size:13px;color:#555;padding:5px 0">Phone</td>
              <td style="font-size:14px;color:#111;padding:5px 0"><a href="tel:${customer.phone}" style="color:#111;text-decoration:none">${customer.phone}</a></td>
            </tr>
            ${customer.email ? `
            <tr>
              <td style="font-size:13px;color:#555;padding:5px 0">Email</td>
              <td style="font-size:14px;color:#111;padding:5px 0"><a href="mailto:${customer.email}" style="color:#111">${customer.email}</a></td>
            </tr>` : ''}
            ${customer.address ? `
            <tr>
              <td style="font-size:13px;color:#555;padding:5px 0;vertical-align:top">Address</td>
              <td style="font-size:14px;color:#111;padding:5px 0">${customer.address}</td>
            </tr>` : ''}
            ${customer.notes ? `
            <tr>
              <td style="font-size:13px;color:#555;padding:5px 0;vertical-align:top">Notes</td>
              <td style="font-size:14px;color:#555;font-style:italic;padding:5px 0">${customer.notes}</td>
            </tr>` : ''}
          </table>

          <!-- Cart -->
          <p style="margin:0 0 12px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;color:#111;border-bottom:2px solid #f0f0f0;padding-bottom:8px">Requested Products</p>
          <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px">
            <thead>
              <tr style="background:#f8f8f8">
                <th style="padding:10px 12px;text-align:left;font-size:12px;font-weight:600;color:#555;text-transform:uppercase;letter-spacing:.5px">Product</th>
                <th style="padding:10px 12px;text-align:left;font-size:12px;font-weight:600;color:#555;text-transform:uppercase;letter-spacing:.5px">SKU</th>
                <th style="padding:10px 12px;text-align:center;font-size:12px;font-weight:600;color:#555;text-transform:uppercase;letter-spacing:.5px">Qty</th>
                <th style="padding:10px 12px;text-align:right;font-size:12px;font-weight:600;color:#555;text-transform:uppercase;letter-spacing:.5px">Unit</th>
                <th style="padding:10px 12px;text-align:right;font-size:12px;font-weight:600;color:#555;text-transform:uppercase;letter-spacing:.5px">Total</th>
              </tr>
            </thead>
            <tbody>
              ${itemRows(items)}
            </tbody>
          </table>

          <!-- Total -->
          <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px">
            <tr>
              <td></td>
              <td style="text-align:right;padding:12px 12px 0;border-top:2px solid #111">
                <span style="font-size:13px;color:#555;margin-right:16px;text-transform:uppercase;letter-spacing:.5px">Estimated Total</span>
                <span style="font-size:20px;font-weight:700;color:#111">${formatINR(total)}</span>
              </td>
            </tr>
          </table>

          <p style="margin:0;font-size:12px;color:#999;line-height:1.6">
            This is a showroom enquiry — please confirm pricing and availability with the customer before invoicing.
          </p>

        </td></tr>

        <!-- Footer -->
        <tr>
          <td style="background:#f8f8f8;padding:16px 32px;border-top:1px solid #eee">
            <p style="margin:0;font-size:12px;color:#aaa;text-align:center">
              The Rangoli Sanitaryware Showroom · Lucknow, Uttar Pradesh
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}


export async function sendEnquiryEmail({ customer, items, total, submittedAt, orderUuid }) {
  const vendorEmail = process.env.VENDOR_EMAIL?.trim();
  if (!vendorEmail) {
    throw new Error('VENDOR_EMAIL is not set in Backend_RAG/.env');
  }

  const { user } = smtpAuth();
  const html = buildEmailHtml({ customer, items, total, submittedAt, orderUuid });

  const itemList = items
    .map((i) => `${i.name || i.sku} ×${i.qty} — ${formatINR((i.price || 0) * (i.qty || 1))}`)
    .join(', ');

  const refPrefix = orderUuid ? `[${orderUuid}] ` : '';

  await getTransporter().sendMail({
    from:    `"The Rangoli Website" <${user}>`,
    to:      vendorEmail,
    subject: `${refPrefix}New Quote Request — ${customer.name} (${customer.phone})`,
    text:    `${orderUuid ? `Order reference: ${orderUuid}\n\n` : ''}New quote request from ${customer.name} (${customer.phone}${customer.email ? `, ${customer.email}` : ''}).\n\nProducts: ${itemList}\n\nTotal: ${formatINR(total)}\n\nAddress: ${customer.address || 'not provided'}\nNotes: ${customer.notes || 'none'}`,
    html,
  });
}