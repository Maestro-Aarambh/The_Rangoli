/**
 * src/controllers/enquiry.controller.js
 */

import Order from '../models/order.model.js';
import { sendEnquiryEmail } from '../util/mail.util.js';

export async function submitEnquiry(req, res, next) {
  try {
    const { customer: rawCustomer, items } = req.body;

    // Basic validation
    if (!rawCustomer?.name?.trim() || !rawCustomer?.phone?.trim()) {
      return res.status(400).json({ message: 'Name and phone are required.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Cart is empty.' });
    }

    const customer = {
      name: rawCustomer.name.trim(),
      phone: rawCustomer.phone.trim(),
      email: rawCustomer.email?.trim().toLowerCase() || '',
      address: rawCustomer.address?.trim() || '',
      notes: rawCustomer.notes?.trim() || '',
    };

    const total = items.reduce(
      (sum, i) => sum + (Number(i.price) || 0) * (Number(i.qty) || 1),
      0,
    );

    // 1. Save to MongoDB — respond to customer immediately after this
    const order = await Order.create({ customer, items, total });

    // 2. Notify vendor by email in the background (SMTP must not block the UI)
    void sendEnquiryEmail({
      customer,
      items,
      total,
      submittedAt: order.createdAt,
      orderUuid: order.uuid,
    }).catch((mailErr) => {
      console.error('[mail] Failed to send enquiry email:', mailErr.message);
    });

    return res.status(201).json({
      message: 'Quote request received. Our team will contact you shortly.',
      id: order._id,
      uuid: order.uuid,
    });
  } catch (err) {
    next(err);
  }
}
