import { Router } from 'express';
import {
  deleteEmployee,
  deleteUser,
  demoteEmployeeToUser,
  listUsersByRole,
  listUserOrders,
  promoteUserToEmployee,
} from '../controllers/adminUser.controller.js';
import { streamAdminEvents } from '../controllers/adminEvents.controller.js';
import {
  createPricingRule,
  deletePricingRule,
  getPricingMeta,
  getBrandProductLines,
  listPricingRules,
  searchCatalogProducts,
  searchPricingBrands,
  updatePricingRule,
  updateProductOverride,
} from '../controllers/adminPricing.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/admin.middleware.js';

const router = Router();

router.use('/admin', authenticate, requireAdmin);

router.get('/admin/events/stream', streamAdminEvents);
router.get('/admin/users', listUsersByRole);
router.get('/admin/users/:id/orders', listUserOrders);
router.patch('/admin/users/:id/promote-employee', promoteUserToEmployee);
router.delete('/admin/users/:id', deleteUser);
router.patch('/admin/employees/:id/demote-to-user', demoteEmployeeToUser);
router.delete('/admin/employees/:id', deleteEmployee);

router.get('/admin/pricing/meta', getPricingMeta);
router.get('/admin/pricing/brands', searchPricingBrands);
router.get('/admin/pricing/brands/lines', getBrandProductLines);
router.get('/admin/pricing/rules', listPricingRules);
router.post('/admin/pricing/rules', createPricingRule);
router.patch('/admin/pricing/rules/:id', updatePricingRule);
router.delete('/admin/pricing/rules/:id', deletePricingRule);
router.get('/admin/pricing/products', searchCatalogProducts);
router.patch('/admin/pricing/products/:sku', updateProductOverride);

export default router;
