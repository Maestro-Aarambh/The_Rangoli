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
import {
  createProduct,
  deleteProduct,
  getProductBySku,
  getProductMeta,
  retryProductRagSync,
  searchAdminCatalogProducts,
  updateProduct,
  uploadProductImages,
  bulkUploadProductsCsv,
  downloadBulkCsvTemplate,
} from '../controllers/adminProduct.controller.js';
import {
  getAdminSiteTheme,
  updateSiteTheme,
} from '../controllers/siteTheme.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/admin.middleware.js';
import {
  createCatalogCategory,
  deleteCatalogCategory,
  listAdminCatalogCategories,
  updateCatalogCategory,
} from '../controllers/adminCatalogCategory.controller.js';
import { uploadMultiple, uploadCsv } from '../util/upload.util.js';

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

router.get('/admin/products/meta', getProductMeta);
router.get('/admin/products/bulk-csv/template', downloadBulkCsvTemplate);
router.post('/admin/products/bulk-csv', uploadCsv('csv'), bulkUploadProductsCsv);
router.get('/admin/products/catalog', searchAdminCatalogProducts);
router.get('/admin/products/:sku', getProductBySku);
router.post('/admin/products', uploadMultiple('imageFiles', 10), createProduct);
router.patch('/admin/products/:sku', uploadMultiple('imageFiles', 10), updateProduct);
router.delete('/admin/products/:sku', deleteProduct);
router.post('/admin/products/:sku/sync-rag', retryProductRagSync);
router.post('/admin/products/:sku/images', uploadMultiple('imageFiles', 10), uploadProductImages);

router.get('/admin/site/theme', getAdminSiteTheme);
router.put('/admin/site/theme', updateSiteTheme);

router.get('/admin/catalog/categories', listAdminCatalogCategories);
router.post('/admin/catalog/categories', createCatalogCategory);
router.patch('/admin/catalog/categories/:id', updateCatalogCategory);
router.delete('/admin/catalog/categories/:id', deleteCatalogCategory);

export default router;
