import { Router } from 'express';
import {
  deleteEmployee,
  deleteUser,
  demoteEmployeeToUser,
  listUsersByRole,
  promoteUserToEmployee,
} from '../controllers/adminUser.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/admin.middleware.js';

const router = Router();

router.use('/admin', authenticate, requireAdmin);

router.get('/admin/users', listUsersByRole);
router.patch('/admin/users/:id/promote-employee', promoteUserToEmployee);
router.delete('/admin/users/:id', deleteUser);
router.patch('/admin/employees/:id/demote-to-user', demoteEmployeeToUser);
router.delete('/admin/employees/:id', deleteEmployee);

export default router;
