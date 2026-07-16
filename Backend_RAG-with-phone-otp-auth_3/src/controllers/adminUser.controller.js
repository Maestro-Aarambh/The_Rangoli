/**
 * Admin-only user/employee management.
 * Promote user (3) → employee (2); demote employee → user; delete customer or employee accounts.
 */

import VerifiedUser from '../models/verified_user.model.js';
import { loadOrdersForUser } from '../util/orderSync.util.js';
import { recalculateOrderPricing } from '../util/orderPricing.util.js';
import {
  isAdminUser,
  resolveUserRole,
  ROLE_ADMIN,
  ROLE_EMPLOYEE,
  ROLE_USER,
} from '../config/roles.js';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function serializeAdminUser(doc) {
  const u = doc.toObject ? doc.toObject() : doc;
  const role = resolveUserRole(u);
  return {
    id: String(u._id),
    uuid: u.uuid || '',
    name: u.name,
    phone: u.phone,
    email: u.email || '',
    role,
    isVerified: u.isVerified,
    orderCount: (u.orders || []).length,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

function serializeUserOrderSummary(doc) {
  const o = doc.toObject ? doc.toObject() : doc;
  const priced = recalculateOrderPricing(o);
  return {
    id: String(o._id),
    uuid: o.uuid || '',
    customerUuid: o.customerUuid || '',
    status: o.status,
    total: priced.total,
    itemCount: (o.items || []).reduce((s, i) => s + (Number(i.qty) || 1), 0),
    createdAt: o.createdAt,
  };
}

function assertAdminActor(req, res) {
  if (!isAdminUser(req.user)) {
    res.status(403).json({ message: 'Admin access required.' });
    return false;
  }
  return true;
}

function assertNotSelf(req, res, targetId) {
  if (String(req.user._id) === String(targetId)) {
    res.status(403).json({ message: 'You cannot modify your own account through this action.' });
    return false;
  }
  return true;
}

export async function listUsersByRole(req, res, next) {
  try {
    if (!assertAdminActor(req, res)) return;

    const role = Number(req.query.role);
    if (![ROLE_USER, ROLE_EMPLOYEE].includes(role)) {
      return res.status(400).json({ message: 'role must be 2 (employee) or 3 (user).' });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(MAX_LIMIT, parseInt(req.query.limit, 10) || DEFAULT_LIMIT);
    const search = req.query.search?.trim();

    const filter = { role };
    if (search) {
      const re = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: re }, { phone: re }, { email: re }];
    }

    const [docs, total] = await Promise.all([
      VerifiedUser.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      VerifiedUser.countDocuments(filter),
    ]);

    return res.json({
      users: docs.map(serializeAdminUser),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

/** List orders placed by a customer account (linked via user.orders UUIDs). */
export async function listUserOrders(req, res, next) {
  try {
    if (!assertAdminActor(req, res)) return;

    const { id } = req.params;
    const target = await VerifiedUser.findById(id).lean();
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const role = resolveUserRole(target);
    if (role === ROLE_ADMIN) {
      return res.status(400).json({ message: 'Admin accounts do not have customer orders.' });
    }

    const orderDocs = await loadOrdersForUser(target);

    return res.json({
      user: serializeAdminUser(target),
      orders: orderDocs.map(serializeUserOrderSummary),
    });
  } catch (err) {
    next(err);
  }
}

/** Promote customer (role 3) to employee (role 2). */
export async function promoteUserToEmployee(req, res, next) {
  try {
    if (!assertAdminActor(req, res)) return;

    const { id } = req.params;
    if (!assertNotSelf(req, res, id)) return;

    const target = await VerifiedUser.findById(id);
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const role = resolveUserRole(target);
    if (role === ROLE_ADMIN) {
      return res.status(403).json({ message: 'Admin accounts cannot be changed.' });
    }
    if (role === ROLE_EMPLOYEE) {
      return res.status(400).json({ message: 'This account is already an employee.' });
    }
    if (role !== ROLE_USER) {
      return res.status(400).json({ message: 'Only customer accounts can be promoted to employee.' });
    }

    target.role = ROLE_EMPLOYEE;
    await target.save();

    return res.json({
      message: 'User promoted to employee.',
      user: serializeAdminUser(target),
    });
  } catch (err) {
    next(err);
  }
}

/** Demote employee (role 2) back to customer (role 3). Account is kept. */
export async function demoteEmployeeToUser(req, res, next) {
  try {
    if (!assertAdminActor(req, res)) return;

    const { id } = req.params;
    if (!assertNotSelf(req, res, id)) return;

    const target = await VerifiedUser.findById(id);
    if (!target) {
      return res.status(404).json({ message: 'Employee not found.' });
    }

    const role = resolveUserRole(target);
    if (role === ROLE_ADMIN) {
      return res.status(403).json({ message: 'Admin accounts cannot be changed.' });
    }
    if (role !== ROLE_EMPLOYEE) {
      return res.status(400).json({
        message: 'Only employee accounts can be moved back to customers.',
      });
    }

    target.role = ROLE_USER;
    await target.save();

    return res.json({
      message: 'Employee moved back to customer.',
      user: serializeAdminUser(target),
    });
  } catch (err) {
    next(err);
  }
}

/** Remove a customer account (role 3). Deletes the record. */
export async function deleteUser(req, res, next) {
  try {
    if (!assertAdminActor(req, res)) return;

    const { id } = req.params;
    if (!assertNotSelf(req, res, id)) return;

    const target = await VerifiedUser.findById(id);
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const role = resolveUserRole(target);
    if (role === ROLE_ADMIN) {
      return res.status(403).json({ message: 'Admin accounts cannot be deleted.' });
    }
    if (role !== ROLE_USER) {
      return res.status(400).json({
        message: 'Only customer accounts can be deleted from this screen.',
      });
    }

    await VerifiedUser.findByIdAndDelete(target._id);

    return res.json({ message: 'User account deleted.' });
  } catch (err) {
    next(err);
  }
}

/** Remove an employee account when they leave. Deletes the record. */
export async function deleteEmployee(req, res, next) {
  try {
    if (!assertAdminActor(req, res)) return;

    const { id } = req.params;
    if (!assertNotSelf(req, res, id)) return;

    const target = await VerifiedUser.findById(id);
    if (!target) {
      return res.status(404).json({ message: 'Employee not found.' });
    }

    const role = resolveUserRole(target);
    if (role === ROLE_ADMIN) {
      return res.status(403).json({ message: 'Admin accounts cannot be deleted.' });
    }
    if (role !== ROLE_EMPLOYEE) {
      return res.status(400).json({
        message: 'Only employee accounts can be removed from this screen.',
      });
    }

    await VerifiedUser.findByIdAndDelete(target._id);

    return res.json({ message: 'Employee account removed.' });
  } catch (err) {
    next(err);
  }
}
