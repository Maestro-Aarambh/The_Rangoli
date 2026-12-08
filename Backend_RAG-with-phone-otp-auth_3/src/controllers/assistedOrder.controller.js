/**
 * Showroom assisted orders — admin/employee places quotes for walk-in customers.
 * New customers verified via OTP on their phone (no login cookie for customer).
 */

import VerifiedUser from '../models/verified_user.model.js';
import Order from '../models/order.model.js';
import { validatePhone } from '../util/phone.util.js';
import { sendOtp as sendTwilioOtp, checkOtp as checkTwilioOtp } from '../services/twilio.service.js';
import { attachOrderToUser } from '../util/orderSync.util.js';
import { sendEnquiryEmail } from '../util/mail.util.js';
import { notifyNewOrderPlaced } from '../util/sse.util.js';
import { resolveOrderLineItems, orderTotalFromItems } from '../util/orderPricing.util.js';
import {
  resolveUserRole,
  ROLE_USER,
} from '../config/roles.js';
import { ensureUserUuid, userUuidOf } from '../util/customerUuid.util.js';

function serializeCustomer(doc) {
  const u = doc.toObject ? doc.toObject() : doc;
  return {
    id: String(u._id),
    uuid: u.uuid || '',
    name: u.name,
    phone: u.phone,
    email: u.email || '',
    address: u.address || '',
    role: resolveUserRole(u),
  };
}

async function loadCustomerById(customerId) {
  const customer = await VerifiedUser.findById(customerId);
  if (!customer || resolveUserRole(customer) !== ROLE_USER) {
    return null;
  }
  return customer;
}

export async function searchCustomers(req, res, next) {
  try {
    const search = req.query.search?.trim();
    if (!search || search.length < 2) {
      return res.json({ customers: [] });
    }

    const re = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const docs = await VerifiedUser.find({
      role: ROLE_USER,
      $or: [{ name: re }, { phone: re }, { email: re }],
    })
      .sort({ createdAt: -1 })
      .limit(15)
      .lean();

    return res.json({
      customers: docs.map((doc) => serializeCustomer(doc)),
    });
  } catch (err) {
    next(err);
  }
}

export async function sendCustomerOtp(req, res, next) {
  try {
    const validation = validatePhone(req.body.phone);
    if (!validation.ok) {
      return res.status(400).json({ message: validation.message });
    }
    const { phone } = validation;

    const existing = await VerifiedUser.findOne({ phone }).lean();
    if (existing && resolveUserRole(existing) !== ROLE_USER) {
      return res.status(400).json({
        message: 'This phone belongs to a staff account — use a customer number.',
      });
    }

    await sendTwilioOtp(phone);

    return res.status(200).json({
      message: 'OTP sent to customer phone.',
      isNewUser: !existing,
    });
  } catch (err) {
    if (typeof err?.status === 'number') {
      return res.status(err.status).json({ message: err.message || 'Failed to send OTP.' });
    }
    next(err);
  }
}

export async function verifyCustomerOtp(req, res, next) {
  try {
    const validation = validatePhone(req.body.phone);
    if (!validation.ok) {
      return res.status(400).json({ message: validation.message });
    }
    const { phone } = validation;

    const otp = String(req.body.otp || '').trim();
    if (!otp) {
      return res.status(400).json({ message: 'OTP is required.' });
    }

    const status = await checkTwilioOtp(phone, otp);
    if (status !== 'approved') {
      return res.status(400).json({ message: 'Invalid or expired OTP.' });
    }

    let customer = await VerifiedUser.findOne({ phone });

    if (!customer) {
      const name = req.body.name?.trim();
      if (!name) {
        return res.status(400).json({ message: 'Customer name is required for a new account.' });
      }
      customer = await VerifiedUser.create({
        name,
        phone,
        isVerified: true,
        role: ROLE_USER,
      });
    } else {
      const role = resolveUserRole(customer);
      if (role !== ROLE_USER) {
        return res.status(400).json({
          message: 'This phone belongs to a staff account — use a customer number.',
        });
      }
      if (!customer.isVerified) {
        customer.isVerified = true;
        await customer.save();
      }
      if (req.body.name?.trim() && customer.name !== req.body.name.trim()) {
        customer.name = req.body.name.trim();
        await customer.save();
      }
    }

    await ensureUserUuid(customer);

    return res.status(200).json({
      message: 'Customer verified.',
      customer: serializeCustomer(customer),
    });
  } catch (err) {
    if (typeof err?.status === 'number') {
      return res.status(err.status).json({ message: err.message || 'Failed to verify OTP.' });
    }
    next(err);
  }
}

export async function submitAssistedEnquiry(req, res, next) {
  try {
    const actor = req.user;
    const { customerId, items, address, notes } = req.body;

    if (!customerId) {
      return res.status(400).json({ message: 'customerId is required.' });
    }

    const customer = await loadCustomerById(customerId);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found.' });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Cart is empty.' });
    }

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
      customer.address = trimmedAddress;
      await customer.save();
    }

    const customerSnapshot = {
      name: customer.name,
      phone: customer.phone,
      email: customer.email || '',
      address: trimmedAddress || customer.address || '',
      notes: trimmedNotes,
    };

    const total = orderTotalFromItems(resolvedItems);

    await ensureUserUuid(customer);

    const order = await Order.create({
      customer: customerSnapshot,
      customerUuid: userUuidOf(customer),
      items: resolvedItems,
      subtotal: total,
      total,
      placedBy: {
        userId: actor._id,
        name: actor.name,
        role: resolveUserRole(actor),
      },
    });

    notifyNewOrderPlaced(order);

    try {
      await attachOrderToUser(customer, order);
    } catch (linkErr) {
      console.error('[assisted] Failed to link order to customer:', linkErr.message);
    }

    void sendEnquiryEmail({
      customer: customerSnapshot,
      items: resolvedItems,
      total,
      submittedAt: order.createdAt,
      orderUuid: order.uuid,
    }).catch((mailErr) => {
      console.error('[mail] Failed to send enquiry email:', mailErr.message);
    });

    return res.status(201).json({
      message: 'Quote request placed for customer.',
      id: order._id,
      uuid: order.uuid,
      customerUuid: order.customerUuid || '',
      total: order.total,
      itemCount: resolvedItems.reduce((sum, i) => sum + (Number(i.qty) || 1), 0),
      placedBy: {
        name: actor.name,
        role: resolveUserRole(actor),
      },
      customer: serializeCustomer(customer),
    });
  } catch (err) {
    next(err);
  }
}
