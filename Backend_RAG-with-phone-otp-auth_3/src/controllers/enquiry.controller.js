/**
 * src/controllers/enquiry.controller.js
 *
 * Quote requests require OTP-verified login. Customer details come from the
 * logged-in VerifiedUser; optional address/notes may be sent in the body.
 */

import Order from '../models/order.model.js';
import { sendEnquiryEmail } from '../util/mail.util.js';
import { attachOrderToUser } from '../util/orderSync.util.js';
import { notifyNewOrderPlaced } from '../util/sse.util.js';

export async function submitEnquiry(req, res, next) {
  try {
    const user = req.user;

    if (!user?.isVerified) {
      return res.status(403).json({
        message: 'Please sign in and verify your phone with OTP before requesting a quote.',
      });
    }

    const { items, address, notes } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Cart is empty.' });
    }

    const trimmedAddress = address?.trim() || '';
    const trimmedNotes = notes?.trim() || '';

    if (trimmedAddress) {
      user.address = trimmedAddress;
      await user.save();
    }

    const customer = {
      name: user.name,
      phone: user.phone,
      email: user.email || '',
      address: trimmedAddress || user.address || '',
      notes: trimmedNotes,
    };

    const total = items.reduce(
      (sum, i) => sum + (Number(i.price) || 0) * (Number(i.qty) || 1),
      0,
    );

    const order = await Order.create({ customer, items, total });

    notifyNewOrderPlaced(order);

    try {
      await attachOrderToUser(user, order);
    } catch (linkErr) {
      console.error('[account] Failed to link order to user:', linkErr.message);
    }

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
