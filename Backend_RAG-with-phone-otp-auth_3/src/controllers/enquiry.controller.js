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
import { resolveOrderLineItems, orderTotalFromItems } from '../util/orderPricing.util.js';
import { ensureUserUuid, userUuidOf } from '../util/customerUuid.util.js';

export async function submitEnquiry(req, res, next) {
  try {
    const user = req.user;

    if (!user?.isVerified) {
      return res.status(403).json({
        message: 'Please sign in and verify your phone with OTP before requesting a quote.',
      });
    }

    const { items, address, notes } = req.body;

    let resolvedItems;
    try {
      resolvedItems = await resolveOrderLineItems(items);
    } catch (pricingErr) {
      const status = pricingErr.status || 400;
      return res.status(status).json({ message: pricingErr.message });
    }

    const trimmedAddress = address?.trim() || '';
    const trimmedNotes = notes?.trim() || '';

    if (trimmedAddress) {
      user.address = trimmedAddress;
      await user.save();
    }

    await ensureUserUuid(user);

    const customer = {
      name: user.name,
      phone: user.phone,
      email: user.email || '',
      address: trimmedAddress || user.address || '',
      notes: trimmedNotes,
    };

    const total = orderTotalFromItems(resolvedItems);

    const order = await Order.create({
      customer,
      customerUuid: userUuidOf(user),
      items: resolvedItems,
      subtotal: total,
      total,
    });

    notifyNewOrderPlaced(order);

    try {
      await attachOrderToUser(user, order);
    } catch (linkErr) {
      console.error('[account] Failed to link order to user:', linkErr.message);
    }

    void sendEnquiryEmail({
      customer,
      items: resolvedItems,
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
      customerUuid: order.customerUuid || '',
    });
  } catch (err) {
    next(err);
  }
}
